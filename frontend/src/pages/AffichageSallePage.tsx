/**
 * Écran d'affichage devant une salle (0.29.0, étape 24, point 2 ; SAL-10, SEC-04) : page publique, sans connexion, ouverte
 * par une adresse à jeton (/affichage/<jeton>) sur une tablette ou un écran. Montre en français et en néerlandais à la
 * fois (l'écran est lu par tous) : le nom de la salle, « Libre » ou « Occupée jusqu'à … » ou « Fermée », et les heures
 * occupées du jour, jamais l'objet ni les personnes. Se relit chaque minute ; une adresse révoquée le dit.
 * La couleur n'est jamais seule : l'état est écrit, en grand.
 */
import { useEffect, useState } from 'react';
import { Spin, theme } from 'antd';
import { useParams } from 'react-router-dom';
import { translations } from '../i18n';

interface Ecran {
  salle: { code: string; nom_fr: string; nom_nl: string }; date: string; heure: string; ouverture: { debut: string; fin: string } | null;
  occupee: number; jusqua: string | null; fermee: number;
  occupations: { debut: string; fin: string; etat: string }[]; fermetures: { debut: string | null; fin: string | null; motif_fr: string; motif_nl: string }[];
}

/** Texte dans les deux langues, « Libre · Vrij ». */
const deux = (cle: string, remplace: Record<string, string> = {}) => ['fr', 'nl'].map((l) => {
  let s = translations[cle]?.[l as 'fr' | 'nl'] || cle;
  for (const [k, v] of Object.entries(remplace)) s = s.replace(`{${k}}`, v);
  return s;
}).join(' · ');

export default function AffichageSallePage() {
  const { jeton } = useParams();
  const { token } = theme.useToken();
  const [ecran, setEcran] = useState<Ecran | null>(null);
  const [introuvable, setIntrouvable] = useState(false);

  useEffect(() => {
    let vivant = true;
    const lire = async () => {
      try {
        const r = await fetch(`/api/affichage/${encodeURIComponent(jeton || '')}`, { credentials: 'omit' });
        if (!vivant) return;
        if (r.status === 404) { setIntrouvable(true); setEcran(null); return; }
        if (r.ok) { setEcran((await r.json()).data); setIntrouvable(false); }
      } catch { /* pas de réseau : l'écran garde la dernière lecture */ }
    };
    lire();
    const id = window.setInterval(lire, 60000);
    return () => { vivant = false; window.clearInterval(id); };
  }, [jeton]);

  const cadre = { minHeight: '100vh', padding: 'clamp(16px, 4vw, 48px)', background: token.colorBgLayout, color: token.colorText, fontFamily: token.fontFamily };
  if (introuvable) return <main style={cadre}><h1 style={{ fontSize: 28 }}>{deux('affichage.introuvable')}</h1></main>;
  if (!ecran) return <main style={{ ...cadre, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Spin size="large" /></main>;

  const etat = ecran.fermee ? 'affichage.fermee' : ecran.occupee ? 'affichage.occupee' : 'affichage.libre';
  const couleur = ecran.fermee || ecran.occupee ? token.colorError : token.colorSuccess;
  const jour = `${ecran.date.slice(8, 10)}/${ecran.date.slice(5, 7)}/${ecran.date.slice(0, 4)}`;
  return (
    <main className="affichage-salle" style={cadre}>
      <h1 style={{ fontSize: 'clamp(24px, 5vw, 48px)', margin: 0 }}>{ecran.salle.nom_fr}{ecran.salle.nom_nl !== ecran.salle.nom_fr ? ` · ${ecran.salle.nom_nl}` : ''}</h1>
      <p style={{ fontSize: 'clamp(16px, 2.5vw, 24px)', margin: '4px 0 24px', color: token.colorTextSecondary }}>{`${ecran.salle.code} · ${jour} · ${ecran.heure}`}</p>
      <div role="status" aria-live="polite" className="affichage-etat"
        style={{ border: `6px solid ${couleur}`, borderRadius: 16, padding: 'clamp(16px, 3vw, 32px)', background: token.colorBgContainer, marginBottom: 24 }}>
        <div style={{ fontSize: 'clamp(36px, 9vw, 96px)', fontWeight: 700, lineHeight: 1.1 }}>{deux(etat)}</div>
        {ecran.jusqua && <div style={{ fontSize: 'clamp(20px, 4vw, 40px)' }}>{deux('affichage.jusqua', { h: ecran.jusqua })}</div>}
      </div>
      <h2 style={{ fontSize: 'clamp(18px, 3vw, 28px)' }}>{deux('affichage.aujourdhui')}</h2>
      {ecran.occupations.length || ecran.fermetures.length ? (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: 'clamp(18px, 3vw, 28px)' }}>
          {ecran.fermetures.map((f, i) => (
            <li key={`f${i}`} style={{ padding: '6px 0', borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
              {`${f.debut ? `${f.debut}–${f.fin}` : '00:00–24:00'} · ${deux('affichage.fermee')} (${f.motif_fr} · ${f.motif_nl})`}
            </li>
          ))}
          {ecran.occupations.map((o) => (
            <li key={`${o.debut}${o.fin}`} style={{ padding: '6px 0', borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
              {`${o.debut}–${o.fin} · ${deux('affichage.occupee')}${o.etat === 'en_attente' ? ` (${deux('affichage.attente')})` : ''}`}
            </li>
          ))}
        </ul>
      ) : <p style={{ fontSize: 'clamp(18px, 3vw, 28px)' }}>{deux('affichage.aucune')}</p>}
    </main>
  );
}
