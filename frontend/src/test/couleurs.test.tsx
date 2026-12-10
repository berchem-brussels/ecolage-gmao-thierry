/**
 * Rouge des messages d'erreur (écart E-26, 0.7.0, point 6 bis) : contraste d'au moins 4,5:1 sur tous les fonds de
 * l'application, en clair et en sombre, à partir du thème réel (buildTheme) ; le rouge rendu par Ant Design sous un
 * champ et par « Ce champ est obligatoire » est bien celui du thème ; plus aucun rouge par défaut codé en dur.
 */
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Button, ConfigProvider, Form, Input, Typography, theme } from 'antd';
import { buildTheme } from '../App';
import { FALLBACK_SETTINGS } from '../contexts/SettingsContext';
import { I18nProvider } from '../contexts/I18nContext';
import ErreurObligatoire from '../components/ErreurObligatoire';
import { FONDS, contraste, teintes, melanger, REPERE, TEXTE_DISCRET } from '../couleurs';

const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

describe('rouge des erreurs (E-26)', () => {
  for (const [mode, sombre] of [['clair', false], ['sombre', true]] as const) {
    it(`${mode} : rouge d'erreur et texte des boutons de danger à 4,5:1 au moins`, () => {
      const th = buildTheme(FALLBACK_SETTINGS, sombre) as Parameters<typeof theme.getDesignToken>[0] & { components: { Button: { dangerColor: string } } };
      // Jetons tels qu'Ant Design les calcule (l'algorithme sombre retouche la graine).
      const jetons = theme.getDesignToken(th) as unknown as Record<string, string>;
      for (const cle of ['colorError', 'colorErrorText']) {
        for (const fond of FONDS[mode]) expect(contraste(jetons[cle], fond), `${cle} ${jetons[cle]} sur ${fond}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(contraste(th.components.Button.dangerColor, jetons.colorError)).toBeGreaterThanOrEqual(4.5);
    });

    it(`${mode} : le message sous un champ et « Ce champ est obligatoire » prennent le rouge du thème`, async () => {
      const th = buildTheme(FALLBACK_SETTINGS, sombre);
      const jetons = theme.getDesignToken(th as Parameters<typeof theme.getDesignToken>[0]) as unknown as Record<string, string>;
      render(
        <ConfigProvider theme={th}>
          <I18nProvider defaultLang="fr">
            <Form onFinish={() => {}}>
              <Form.Item name="x" label="Champ" rules={[{ required: true, message: 'Obligatoire ici' }]}><Input /></Form.Item>
              <Button htmlType="submit">Envoyer</Button>
            </Form>
            <ErreurObligatoire id="e" />
            <Typography.Text type="danger">Texte en danger</Typography.Text>
          </I18nProvider>
        </ConfigProvider>,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));
      const sous = await screen.findByText('Obligatoire ici');
      expect(getComputedStyle(sous.closest('.ant-form-item-explain-error') as HTMLElement).color).toBe(rgb(jetons.colorError));
      expect(document.getElementById('e')!.style.color).toBe(rgb(jetons.colorError));
      expect(getComputedStyle(screen.getByText('Texte en danger')).color).toBe(rgb(jetons.colorErrorText));
    });
  }

  it('aucun rouge par défaut d’Ant Design (#ff4d4f) codé en dur dans les écrans', () => {
    const src = resolve(process.cwd(), 'src');
    const fichiers = (d: string): string[] => readdirSync(d).flatMap((f) => {
      const p = join(d, f);
      return statSync(p).isDirectory() ? (f === 'test' ? [] : fichiers(p)) : /\.(tsx?|css)$/.test(f) ? [p] : [];
    });
    for (const f of fichiers(src)) expect(readFileSync(f, 'utf8'), f).not.toMatch(/#ff4d4f/i);
  });
});

describe('texte discret (0.13.0, D10 du contrôle DV-113)', () => {
  for (const [mode, sombre] of [['clair', false], ['sombre', true]] as const) {
    it(`${mode} : « (valeur par défaut) » et tout texte secondaire à 4,5:1 au moins, rendus dans la couleur du thème`, () => {
      const th = buildTheme(FALLBACK_SETTINGS, sombre);
      const jetons = theme.getDesignToken(th as Parameters<typeof theme.getDesignToken>[0]) as unknown as Record<string, string>;
      for (const fond of FONDS[mode]) expect(contraste(jetons.colorTextDescription, fond), `${jetons.colorTextDescription} sur ${fond}`).toBeGreaterThanOrEqual(4.5);
      render(<ConfigProvider theme={th}><Typography.Text type="secondary" className="reglage-defaut">(valeur par défaut)</Typography.Text></ConfigProvider>);
      expect(getComputedStyle(screen.getByText('(valeur par défaut)')).color).toBe(rgb(jetons.colorTextDescription));
    });
  }
});

describe('0.28.0 : style du kit de Renaud (E-62), contraste AA en clair et en sombre', () => {
  // Palette livrée lue dans la configuration du serveur (instance.defaut.json), pas recopiée.
  const instanceDefaut = JSON.parse(readFileSync(resolve(__dirname, '../../../backend/config/instance.defaut.json'), 'utf8')) as { theme: typeof FALLBACK_SETTINGS.theme };
  const palettes = { 'palette livrée': instanceDefaut.theme, 'palette de secours': FALLBACK_SETTINGS.theme };
  for (const [nom, p] of Object.entries(palettes)) {
    it(`${nom} : élément choisi du menu (texte sur la teinte) à 4,5:1 au moins, en clair et en sombre`, () => {
      const tt = teintes(p.primary);
      expect(contraste(p.primary, tt.clair), `${p.primary} sur ${tt.clair}`).toBeGreaterThanOrEqual(4.5);
      expect(contraste(p.primary_text_dark, tt.sombre), `${p.primary_text_dark} sur ${tt.sombre}`).toBeGreaterThanOrEqual(4.5);
    });
    it(`${nom} : sélecteur plein (texte blanc sur la couleur principale) à 4,5:1 au moins`, () => {
      expect(contraste('#ffffff', p.primary)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${nom} : jetons du menu dans le thème Ant Design (teinte calculée, jamais écrite en dur)`, () => {
      const s = { ...FALLBACK_SETTINGS, theme: { ...FALLBACK_SETTINGS.theme, ...p } };
      const clair = buildTheme(s, false).components.Menu as Record<string, unknown>;
      const sombre = buildTheme(s, true).components.Menu as Record<string, unknown>;
      expect(clair.itemSelectedBg).toBe(teintes(p.primary).clair);
      expect(clair.itemSelectedColor).toBe(p.primary);
      expect(sombre.itemSelectedBg).toBe(teintes(p.primary).sombre);
      expect(sombre.itemSelectedColor).toBe(p.primary_text_dark);
    });
  }
  it('titres de groupe, repère numéroté et texte fort à 4,5:1 au moins', () => {
    expect(contraste('#595959', '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contraste(TEXTE_DISCRET.sombre, '#1f1f1f')).toBeGreaterThanOrEqual(4.5);
    expect(contraste('#ffffff', REPERE)).toBeGreaterThanOrEqual(4.5);
    expect(contraste('#333333', '#fafafa')).toBeGreaterThanOrEqual(4.5);
  });
  it('mélange de deux couleurs : bornes et milieu', () => {
    expect(melanger('#000000', '#ffffff', 0)).toBe('#ffffff');
    expect(melanger('#000000', '#ffffff', 1)).toBe('#000000');
    expect(melanger('#006265', '#ffffff', 0.1)).toBe('#e6eff0');
  });
  it('la feuille du kit ne définit aucune couleur d\u2019institution ni de menu sombre restant', () => {
    const css = readFileSync(resolve(__dirname, '../styles/kit.css'), 'utf8') + readFileSync(resolve(__dirname, '../index.css'), 'utf8');
    expect(css).not.toMatch(/#006265|#005254|ant-menu-dark/i);
    expect(readFileSync(resolve(__dirname, '../components/AppLayout.tsx'), 'utf8')).not.toMatch(/theme="dark"/);
  });
});
