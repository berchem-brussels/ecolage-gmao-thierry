/**
 * Point d'accès à l'API (version 0.8.0, point 1) : le dépôt d'un fichier part en formulaire multipart au champ
 * « fichier », avec le jeton anti-CSRF et sans en-tête Content-Type posé à la main (le navigateur pose la frontière).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, setCsrfToken } from '../api';

const reponse = (status: number, json: unknown) => ({ ok: status < 400, status, statusText: '', json: async () => json });

afterEach(() => { vi.unstubAllGlobals(); setCsrfToken(null); });

describe('api.upload', () => {
  it('envoie un FormData au champ « fichier », avec le jeton anti-CSRF', async () => {
    const fetchMock = vi.fn(async () => reponse(200, { data: { id: 3, has_photo: 1 }, meta: { envelope: 1 } }));
    vi.stubGlobal('fetch', fetchMock);
    setCsrfToken('jeton-1');
    const blob = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' });
    const r = await api.upload<{ has_photo: number }>('/lieux/3/photo', blob);
    expect(r.has_photo).toBe(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/lieux/3/photo');
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers['X-CSRF-Token']).toBe('jeton-1');
    expect(headers['Content-Type']).toBeUndefined();
    expect(init.body).toBeInstanceOf(FormData);
    const f = (init.body as FormData).get('fichier') as File;
    expect(f.type).toBe('image/jpeg');
    expect(f.name).toBe('fichier');
  });

  it('rend une ApiError codée sur un refus du serveur (413)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => reponse(413, { error: true, code: 'PAYLOAD_TOO_LARGE', message: 'Contenu trop volumineux.' })));
    const e = (await api.upload('/lieux/3/photo', new Blob(['x'], { type: 'image/png' })).catch((x: unknown) => x)) as ApiError;
    expect(e).toBeInstanceOf(ApiError);
    expect(e.status).toBe(413);
    expect(e.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

describe('api.page : liste entière (0.37.0, D8)', () => {
  const serveur = (total: number) => vi.fn(async (url: string) => {
    const p = new URL(url, 'http://x').searchParams;
    const [limit, offset] = [Number(p.get('limit') || 50), Number(p.get('offset') || 0)];
    return reponse(200, { data: Array.from({ length: Math.max(0, Math.min(limit, total - offset)) }, (_, i) => ({ id: offset + i })), meta: { envelope: 1 }, pagination: { total, limit, offset } });
  });
  const lire = async (total: number, chemin: string) => { const f = serveur(total); vi.stubGlobal('fetch', f); const r = await api.page<{ id: number }>(chemin); return { ids: new Set(r.data.map((x) => x.id)).size, lignes: r.data.length, appels: f.mock.calls.length }; };
  it('451 lignes : trois appels, toutes les lignes une fois ; 200 et 12 : un seul appel', async () => {
    expect(await lire(451, '/users?limit=200')).toEqual({ ids: 451, lignes: 451, appels: 3 });
    expect(await lire(200, '/users?q=a&limit=200')).toEqual({ ids: 200, lignes: 200, appels: 1 });
    expect(await lire(12, '/users?limit=200')).toEqual({ ids: 12, lignes: 12, appels: 1 });
  });
  it('écran paginé ou autre taille : inchangé ; plafond de 5 000 lignes ; réponse sans pagination admise', async () => {
    expect((await lire(451, '/controles?limit=50&offset=50')).lignes).toBe(50);
    expect((await lire(451, '/users?limit=200&offset=200')).appels).toBe(1);
    expect((await lire(451, '/users?limit=2000')).appels).toBe(1);
    expect(await lire(7000, '/users?limit=200')).toEqual({ ids: 5000, lignes: 5000, appels: 25 });
    vi.stubGlobal('fetch', vi.fn(async () => reponse(200, { data: Array.from({ length: 200 }, (_, i) => ({ id: i })), meta: { envelope: 1 } })));
    expect((await api.page('/users?limit=200')).data.length).toBe(200);
  });
});
