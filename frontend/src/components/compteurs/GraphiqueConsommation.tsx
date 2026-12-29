/**
 * Graphique des consommations (0.37.0, étape 31, point 4 ; CPT-03) : barres par mois, l'année choisie et, en gris, la
 * précédente. Un mois que les relevés ne couvrent pas en entier est clair et bordé de tirets. Chargé à part (recharts) ;
 * les mêmes nombres sont dans le tableau sous le graphique, que lit le lecteur d'écran.
 */
import { theme } from 'antd';
import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useI18n } from '../../contexts/I18nContext';
import { avecUnite, nomMois, nombre, type SerieConso } from '../../compteurs';

/** Année précédente : gris de contexte, un par thème (3:1 sur le fond, et distinct de la couleur de l'année pour un daltonien). */
const GRIS = { clair: '#7f8998', sombre: '#6b7280' };

export default function GraphiqueConsommation({ serie, annee }: { serie: SerieConso; annee: number }) {
  const { t, lang } = useI18n();
  const { token } = theme.useToken();
  // Couleur des liens : celle de l'institution en clair, sa teinte lisible en sombre.
  const couleur = token.colorLink;
  const gris = /^#[0-7]/.test(token.colorBgContainer) ? GRIS.sombre : GRIS.clair;
  const donnees = serie.mois.map((m, i) => ({ mois: m.mois, courant: m.quantite, courantComplet: m.complet, precedent: serie.precedente[i]?.quantite ?? null, precedentComplet: !!serie.precedente[i]?.complet }));
  const barre = (teinte: string, complet: boolean) => (complet ? { fill: teinte } : { fill: teinte, fillOpacity: 0.3, stroke: teinte, strokeDasharray: '3 2' });
  const texte = { fill: token.colorTextSecondary, fontSize: 12 };
  return (
    <div role="img" aria-label={t('cpt.graphique.alt').replace('{type}', t(`cpt.type.${serie.type}`)).replace('{annee}', String(annee))} style={{ width: '100%', height: 260 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={donnees} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%" accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke={token.colorBorderSecondary} />
          <XAxis dataKey="mois" tickFormatter={(m: number) => nomMois(m, lang, 'short')} tick={texte} tickLine={false} axisLine={{ stroke: token.colorBorder }} interval="preserveStartEnd" minTickGap={4} />
          <YAxis width={56} tick={texte} tickLine={false} axisLine={false} tickFormatter={(n: number) => nombre(n, lang, 1)} />
          <Tooltip cursor={{ fill: token.colorFillTertiary }} contentStyle={{ background: token.colorBgElevated, border: `1px solid ${token.colorBorder}`, borderRadius: 6 }}
            labelStyle={{ color: token.colorText }} itemStyle={{ color: token.colorText }} labelFormatter={(m) => nomMois(Number(m), lang)}
            formatter={(v, nom, p) => {
              const complet = p?.dataKey === 'precedent' ? p?.payload?.precedentComplet : p?.payload?.courantComplet;
              return [`${avecUnite(Number(v), serie.unite, lang, 1)}${complet ? '' : ` (${t('cpt.incomplet')})`}`, nom];
            }} />
          <Legend iconType="square" formatter={(v) => <span style={{ color: token.colorText }}>{v}</span>} />
          <Bar dataKey="precedent" name={String(annee - 1)} fill={gris} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false}>
            {donnees.map((d) => <Cell key={d.mois} {...barre(gris, d.precedentComplet)} />)}
          </Bar>
          <Bar dataKey="courant" name={String(annee)} fill={couleur} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false}>
            {donnees.map((d) => <Cell key={d.mois} {...barre(couleur, d.courantComplet)} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
