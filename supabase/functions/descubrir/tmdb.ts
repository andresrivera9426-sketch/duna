// Cartelera (INV-6b): datos de TMDB (región CO, español) y "dónde ver" de JustWatch vía TMDB. La clave vive solo como secreto
// del servidor (TMDB_READ_TOKEN v4 o TMDB_API_KEY v3). Respuestas guardadas en caché (memoria + tabla cartelera_cache) para que
// la cartelera se actualice sola sin gastar cupo: listas cada 6 h, fichas cada 24 h.
// Atribución obligatoria en la app: "Este producto usa la API de TMDB pero no está respaldado ni certificado por TMDB" y JustWatch.
export type Deps = { token?: string; apiKey?: string; fetch: typeof fetch; cacheGet?: (k: string) => Promise<{ at: number; data: any } | null>; cacheSet?: (k: string, data: any) => Promise<void>; now?: () => number };
const API = 'https://api.themoviedb.org/3';
const IMG = (p: string | null | undefined, s: string) => p ? `https://image.tmdb.org/t/p/${s}${p}` : null;
const mem = new Map<string, { at: number; data: any }>();
export const hasKey = (d: Deps) => !!(d.token || d.apiKey);
export async function tm(d: Deps, path: string, q: Record<string, string | number | undefined> = {}) {
  const u = new URL(API + path);
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '') u.searchParams.set(k, String(v));
  if (!d.token && d.apiKey) u.searchParams.set('api_key', d.apiKey);
  const r = await d.fetch(u.toString(), { headers: { accept: 'application/json', ...(d.token ? { Authorization: 'Bearer ' + d.token } : {}) }, signal: AbortSignal.timeout(9000) });
  if (r.status === 401) throw new Error('clave TMDB inválida');
  if (!r.ok) throw new Error('TMDB ' + r.status);
  return r.json();
}
async function cached<T>(d: Deps, key: string, ttl: number, fn: () => Promise<T>): Promise<T & { _at?: number }> {
  const now = (d.now || Date.now)();
  const m = mem.get(key); if (m && now - m.at < ttl) return { ...(m.data as any), _at: m.at };
  const c = await d.cacheGet?.(key).catch(() => null); if (c && now - c.at < ttl) { mem.set(key, c); return { ...c.data, _at: c.at }; }
  try { const data = await fn(); mem.set(key, { at: now, data }); await d.cacheSet?.(key, data).catch(() => {}); return { ...(data as any), _at: now }; }
  catch (e) { const old = m || c; if (old) return { ...old.data, _at: old.at, viejo: true }; throw e; } // si TMDB falla, se sirve lo último que se tenga
}
const H6 = 6 * 3600e3, H24 = 24 * 3600e3;
const today = (d: Deps) => new Date((d.now || Date.now)() - 5 * 3600e3).toISOString().slice(0, 10); // fecha de Colombia
const shift = (iso: string, days: number) => new Date(Date.parse(iso) + days * 864e5).toISOString().slice(0, 10);
// TMDB deja algunos géneros de TV sin traducir al español
const ES_GEN: Record<string, string> = { 'Action & Adventure': 'Acción y aventura', 'Sci-Fi & Fantasy': 'Ciencia ficción y fantasía', 'War & Politics': 'Bélica y política', Kids: 'Infantil', News: 'Noticias', Soap: 'Telenovela', Talk: 'Entrevistas', Reality: 'Reality' };
export async function genres(d: Deps) {
  return cached(d, 'gen2', 7 * H24, async () => {
    const [a, b] = await Promise.all([tm(d, '/genre/movie/list', { language: 'es' }), tm(d, '/genre/tv/list', { language: 'es' })]);
    const m: Record<string, string> = {}; for (const g of [...(a.genres || []), ...(b.genres || [])]) m[g.id] = g.name = ES_GEN[g.name] || g.name;
    return { map: m, movie: (a.genres || []).map((g: any) => ({ id: g.id, n: g.name })), tv: (b.genres || []).map((g: any) => ({ id: g.id, n: g.name })) };
  });
}
export function card(x: any, gmap: Record<string, string>, m?: string) {
  const media = m || x.media_type || (x.first_air_date !== undefined || x.name ? 'tv' : 'movie');
  const f = x.release_date || x.first_air_date || '';
  return { id: x.id, m: media, t: x.title || x.name || '', to: x.original_title || x.original_name || '', f, y: f ? +f.slice(0, 4) : null,
    p: IMG(x.poster_path, 'w342'), b: IMG(x.backdrop_path, 'w780'), r: x.vote_count ? Math.round((x.vote_average || 0) * 10) / 10 : null, v: x.vote_count || 0,
    g: (x.genre_ids || []).map((i: number) => gmap[i]).filter(Boolean).slice(0, 3), gi: x.genre_ids || [], s: String(x.overview || '').slice(0, 280), pop: x.popularity || 0, adult: !!x.adult };
}
// Varias páginas: la primera es obligatoria (si falla se usa la última copia guardada); las demás son opcionales
const pages = (n: number, f: (p: number) => Promise<any>) => Promise.all(Array.from({ length: n }, (_, i) => i === 0 ? f(1) : f(i + 1).catch(() => ({ results: [] }))));
const uniq = (l: any[]) => { const s = new Set<string>(); return l.filter(x => { const k = x.m + x.id; if (s.has(k)) return false; s.add(k); return true; }); };
// Proveedores con suscripción o gratis en Colombia (ids de TMDB/JustWatch) y su web oficial
export const PROV: Record<number, { n: string; url: string }> = {
  8: { n: 'Netflix', url: 'https://www.netflix.com/co/' }, 119: { n: 'Prime Video', url: 'https://www.primevideo.com/' }, 9: { n: 'Prime Video', url: 'https://www.primevideo.com/' },
  337: { n: 'Disney+', url: 'https://www.disneyplus.com/es-419' }, 1899: { n: 'HBO Max', url: 'https://www.hbomax.com/co/es' }, 384: { n: 'HBO Max', url: 'https://www.hbomax.com/co/es' },
  350: { n: 'Apple TV', url: 'https://tv.apple.com/co' }, 2: { n: 'Apple TV (alquiler)', url: 'https://tv.apple.com/co' }, 531: { n: 'Paramount+', url: 'https://www.paramountplus.com/co/' },
  11: { n: 'MUBI', url: 'https://mubi.com/es/co' }, 283: { n: 'Crunchyroll', url: 'https://www.crunchyroll.com/es' }, 167: { n: 'Claro video', url: 'https://www.clarovideo.com/colombia/homeuser' },
  457: { n: 'ViX', url: 'https://vix.com/' }, 300: { n: 'Pluto TV', url: 'https://pluto.tv/latam' }, 3: { n: 'Google Play Películas', url: 'https://play.google.com/store/movies' }, 192: { n: 'YouTube', url: 'https://www.youtube.com/feed/storefront' },
};
// Canales dentro de otras tiendas ("HBO Max Amazon Channel", "MGM+ Apple TV Channel") y tiendas sin id fijo: se abre la tienda que los vende
export const provUrl = (n: string) => /amazon/i.test(n) ? 'https://www.primevideo.com/' : /apple/i.test(n) ? 'https://tv.apple.com/co' : /movistar/i.test(n) ? 'https://www.movistar.co/'
  : /google play/i.test(n) ? 'https://play.google.com/store/movies' : /claro/i.test(n) ? 'https://www.clarovideo.com/colombia/homeuser' : /netflix/i.test(n) ? 'https://www.netflix.com/co/' : null;
export async function lista(d: Deps, b: any) {
  const kind = String(b?.lista || 'cines'), gen = +b?.genero || 0, prov = +b?.proveedor || 0, media = b?.medio === 'serie' ? 'tv' : 'movie';
  const orden = ['popular', 'nota', 'nuevas'].includes(b?.orden) ? b.orden : 'popular';
  const G = await genres(d); const gm = G.map;
  let items: any[] = [], key = '';
  if (kind === 'cines' || kind === 'proximos') {
    key = 'l:' + kind + (kind === 'proximos' ? ':v2' : '');
    const raw = await cached(d, key, H6, async () => {
      if (kind === 'cines') { const ps = await pages(3, p => tm(d, '/movie/now_playing', { region: 'CO', language: 'es-CO', page: p })); return { results: ps.flatMap((x: any) => x.results || []) }; }
      // Próximos: /movie/upcoming trae pocos para CO; se suma discover con fecha de estreno en cines de Colombia (tipos 2 y 3) en los próximos 5 meses
      const t = today(d);
      const [up, ...disc] = await Promise.all([tm(d, '/movie/upcoming', { region: 'CO', language: 'es-CO', page: 1 }),
        ...[1, 2, 3].map(p => tm(d, '/discover/movie', { region: 'CO', language: 'es-CO', with_release_type: '2|3', 'release_date.gte': shift(t, 1), 'release_date.lte': shift(t, 150), sort_by: 'popularity.desc', include_adult: 'false', page: p }).catch(() => ({ results: [] })))]);
      return { results: [...(up.results || []), ...disc.flatMap((x: any) => x.results || [])] };
    });
    items = uniq(raw.results.map((x: any) => card(x, gm, 'movie')));
    const t = today(d);
    if (kind === 'proximos') items = items.filter(x => x.f && x.f > t).sort((a, b) => a.f.localeCompare(b.f));
    else items = items.filter(x => !x.f || x.f <= shift(t, 7));
  } else if (kind === 'plataformas') {
    key = `l:plat:${media}:${gen}:${prov}:${orden}`;
    const dateK = media === 'movie' ? 'primary_release_date.gte' : 'first_air_date.gte';
    const raw = await cached(d, key, H6, async () => {
      const q: Record<string, any> = { watch_region: 'CO', with_watch_monetization_types: 'flatrate|free|ads', language: 'es-CO', include_adult: 'false',
        sort_by: orden === 'nota' ? 'vote_average.desc' : orden === 'nuevas' ? (media === 'movie' ? 'primary_release_date.desc' : 'first_air_date.desc') : 'popularity.desc',
        'vote_count.gte': orden === 'nota' ? 150 : 15, [dateK]: shift(today(d), orden === 'nota' ? -1095 : -540), [media === 'movie' ? 'primary_release_date.lte' : 'first_air_date.lte']: today(d),
        with_genres: gen || undefined, with_watch_providers: prov || Object.keys(PROV).filter(k => ![2, 3, 192, 9, 384].includes(+k)).join('|') };
      const ps = await pages(2, p => tm(d, '/discover/' + media, { ...q, page: p }));
      return { results: ps.flatMap((x: any) => x.results || []) };
    });
    items = uniq(raw.results.map((x: any) => card(x, gm, media)));
  } else if (kind === 'tendencias') {
    key = 'l:trend';
    const raw = await cached(d, key, H6, () => tm(d, '/trending/all/week', { language: 'es-CO' }));
    items = uniq((raw.results || []).filter((x: any) => x.media_type === 'movie' || x.media_type === 'tv').map((x: any) => card(x, gm)));
  } else throw new Error('lista');
  if (gen && kind !== 'plataformas') items = items.filter(x => x.gi.includes(gen));
  items = items.filter(x => !x.adult && x.t);
  if (kind !== 'proximos' && kind !== 'plataformas') items.sort((a, b) => orden === 'nota' ? (b.r || 0) - (a.r || 0) : orden === 'nuevas' ? String(b.f).localeCompare(String(a.f)) : b.pop - a.pop);
  const mem0 = mem.get(key);
  return { items: items.map(({ gi, pop, adult, ...x }) => x), generos: media === 'tv' && kind === 'plataformas' ? G.tv : G.movie, actualizado: mem0 ? new Date(mem0.at).toISOString() : null,
    proveedores: Object.entries(PROV).filter(([k]) => ![2, 3, 192, 9, 384].includes(+k)).map(([id, p]) => ({ id: +id, n: p.n })) };
}
const LANG_RANK = (v: any) => (v.iso_639_1 === 'es' ? (['MX', 'CO', 'AR', 'CL', 'PE', 'US'].includes(v.iso_3166_1) ? 0 : 1) : v.iso_639_1 === 'en' ? 3 : 5);
export function pickTrailer(videos: any[]) {
  const yt = (videos || []).filter(v => v.site === 'YouTube' && /^[\w-]{11}$/.test(v.key || '') && ['Trailer', 'Teaser'].includes(v.type));
  yt.sort((a, b) => (a.type === 'Trailer' ? 0 : 1) - (b.type === 'Trailer' ? 0 : 1) || (a.official === false ? 1 : 0) - (b.official === false ? 1 : 0) || LANG_RANK(a) - LANG_RANK(b) || String(b.published_at || '').localeCompare(String(a.published_at || '')));
  return yt.map(v => ({ key: v.key, name: v.name, lang: v.iso_639_1 === 'es' ? 'Español' : v.iso_639_1 === 'en' ? 'Inglés' : v.iso_639_1 }));
}
export async function ficha(d: Deps, b: any, okEmbed?: (key: string) => Promise<boolean>) {
  const id = +b?.id, m = b?.m === 'tv' ? 'tv' : 'movie';
  if (!(id > 0)) throw new Error('id');
  const x = await cached(d, `f3:${m}:${id}`, H24, async () => {
    const r = await tm(d, `/${m}/${id}`, { language: 'es-CO', append_to_response: `videos,watch/providers,${m === 'movie' ? 'release_dates' : 'content_ratings'},credits`, include_video_language: 'es,en,null' });
    let s = String(r.overview || ''), sLang = 'es';
    if (!s) { for (const l of ['es-MX', 'es-ES']) { const t = await tm(d, `/${m}/${id}`, { language: l }).catch(() => null); if (t?.overview) { s = t.overview; break; } } }
    if (!s) sLang = 'none';
    const pv = r['watch/providers']?.results?.CO || null;
    const cert = m === 'movie' ? ((r.release_dates?.results || []).find((z: any) => z.iso_3166_1 === 'CO')?.release_dates || []).map((z: any) => z.certification).find(Boolean) || ''
      : ((r.content_ratings?.results || []).find((z: any) => z.iso_3166_1 === 'CO')?.rating || '');
    const coRel = m === 'movie' ? ((r.release_dates?.results || []).find((z: any) => z.iso_3166_1 === 'CO')?.release_dates || []).filter((z: any) => z.type === 3 || z.type === 2).map((z: any) => String(z.release_date).slice(0, 10)).sort()[0] || null : null;
    const prov = (k: string, tipo: string) => (pv?.[k] || []).map((p: any) => ({ id: p.provider_id, n: PROV[p.provider_id]?.n || p.provider_name, logo: IMG(p.logo_path, 'w92'), url: PROV[p.provider_id]?.url || provUrl(p.provider_name), tipo }));
    return {
      id, m, t: r.title || r.name, to: r.original_title || r.original_name, f: r.release_date || r.first_air_date || '', fCO: coRel,
      p: IMG(r.poster_path, 'w500'), b: IMG(r.backdrop_path, 'w1280'), r: r.vote_count ? Math.round(r.vote_average * 10) / 10 : null, v: r.vote_count || 0,
      g: (r.genres || []).map((g: any) => ES_GEN[g.name] || g.name), rt: r.runtime || (r.episode_run_time || [])[0] || null, temporadas: r.number_of_seasons || null,
      s, sLang, cert, tag: r.tagline || '',
      dir: m === 'movie' ? (r.credits?.crew || []).filter((c: any) => c.job === 'Director').map((c: any) => c.name).slice(0, 2) : (r.created_by || []).map((c: any) => c.name).slice(0, 2),
      cast: (r.credits?.cast || []).slice(0, 6).map((c: any) => c.name),
      trailers: pickTrailer(r.videos?.results || []).slice(0, 4),
      donde: pv ? [...prov('flatrate', 'Suscripción'), ...prov('free', 'Gratis'), ...prov('ads', 'Gratis con anuncios'), ...prov('rent', 'Alquiler'), ...prov('buy', 'Compra')] : [],
      jw: pv?.link || null, tmdb: `https://www.themoviedb.org/${m}/${id}`,
    };
  });
  if (okEmbed && x.trailers?.length) { // el tráiler debe poder verse dentro de DUNA (YouTube permite insertarlo)
    const ok = []; for (const t of x.trailers) { if (await okEmbed(t.key).catch(() => false)) ok.push(t); if (ok.length) break; }
    return { ...x, trailers: ok.length ? ok : [] };
  }
  return x;
}
