// Lógica de cartelera del servidor (supabase/functions/descubrir/tmdb.ts) con respuestas simuladas con la forma documentada de
// TMDB v3 (no usa clave ni red). node tests/cartelera-server.mjs
import { build } from 'esbuild'; import fs from 'node:fs';
await build({ entryPoints: ['supabase/functions/descubrir/tmdb.ts'], outfile: '/tmp/tmdb-test.mjs', format: 'esm', platform: 'neutral', logLevel: 'error' });
const TM = await import('/tmp/tmdb-test.mjs?' + Date.now());
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const NOW = Date.parse('2026-12-01T03:00:00Z'); // 30-nov 22:00 en Bogotá
const mv = (id, t, f, g = [28], extra = {}) => ({ id, title: t, original_title: t + ' (orig)', release_date: f, poster_path: `/p${id}.jpg`, backdrop_path: `/b${id}.jpg`, vote_average: 7.26, vote_count: 900, genre_ids: g, overview: 'Sinopsis ' + t, popularity: 100 - id, adult: false, ...extra });
const calls = [];
const fakeFetch = async (url, opt) => {
  const u = new URL(url); calls.push({ path: u.pathname, q: Object.fromEntries(u.searchParams), auth: opt?.headers?.Authorization });
  const P = u.pathname.replace('/3', ''); const page = +u.searchParams.get('page') || 1;
  const J = o => new Response(JSON.stringify(o), { status: 200 });
  if (P === '/genre/movie/list') return J({ genres: [{ id: 28, name: 'Acción' }, { id: 35, name: 'Comedia' }, { id: 27, name: 'Terror' }, { id: 16, name: 'Animación' }] });
  if (P === '/genre/tv/list') return J({ genres: [{ id: 18, name: 'Drama' }, { id: 10765, name: 'Sci-Fi & Fantasy' }] });
  if (P === '/movie/now_playing') return J({ results: page === 1 ? [mv(1, 'Película A', '2026-11-20', [28]), mv(2, 'Comedia B', '2026-11-27', [35]), mv(9, 'Futura', '2027-01-15', [28])] : page === 2 ? [mv(1, 'Película A', '2026-11-20')] : [] });
  if (P === '/movie/upcoming') return J({ results: page === 1 ? [mv(3, 'Pronto C', '2026-12-18', [27]), mv(4, 'Ya salió', '2026-11-10', [28]), mv(5, 'Pronto D', '2026-12-04', [16])] : [] });
  if (P.startsWith('/discover/')) return J({ results: page === 1 ? [{ id: 50, name: 'Serie X', first_air_date: '2026-10-01', genre_ids: [18], vote_average: 8.1, vote_count: 300, poster_path: '/s.jpg', overview: 'Una serie' }] : [] });
  if (P === '/trending/all/week') return J({ results: [{ ...mv(6, 'Tend', '2026-11-01'), media_type: 'movie' }, { id: 7, name: 'Persona', media_type: 'person' }] });
  if (P === '/movie/1') {
    if (u.searchParams.get('language') !== 'es-CO') return J({ overview: '' });
    return J({ id: 1, title: 'Película A', original_title: 'Movie A', release_date: '2026-11-14', poster_path: '/p1.jpg', backdrop_path: '/b1.jpg', vote_average: 7.26, vote_count: 900, runtime: 128, genres: [{ id: 28, name: 'Acción' }], overview: 'Una sinopsis en español.', tagline: '',
      videos: { results: [ { site: 'YouTube', key: 'ENaaaaaaaaa', type: 'Trailer', official: true, iso_639_1: 'en', iso_3166_1: 'US', published_at: '2026-09-01' }, { site: 'YouTube', key: 'ESbbbbbbbbb', type: 'Trailer', official: true, iso_639_1: 'es', iso_3166_1: 'MX', published_at: '2026-09-02' }, { site: 'YouTube', key: 'TEccccccccc', type: 'Teaser', official: true, iso_639_1: 'es', iso_3166_1: 'MX' }, { site: 'Vimeo', key: '123', type: 'Trailer' }, { site: 'YouTube', key: 'FEddddddddd', type: 'Featurette', iso_639_1: 'es' } ] },
      'watch/providers': { results: { CO: { link: 'https://www.themoviedb.org/movie/1/watch?locale=CO', flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg' }], rent: [{ provider_id: 2, provider_name: 'Apple TV', logo_path: '/a.jpg' }] }, US: { flatrate: [{ provider_id: 15, provider_name: 'Hulu' }] } } },
      release_dates: { results: [{ iso_3166_1: 'CO', release_dates: [{ type: 3, release_date: '2026-11-20T00:00:00.000Z', certification: '12' }] }] },
      credits: { crew: [{ job: 'Director', name: 'Dir A' }], cast: [{ name: 'Actor 1' }, { name: 'Actor 2' }] } });
  }
  if (P === '/movie/2') return J({ id: 2, title: 'Sin sinopsis', overview: u.searchParams.get('language') === 'es-ES' ? 'Sinopsis de España.' : '', videos: { results: [] } });
  return new Response('{}', { status: 404 });
};
const store = new Map();
const deps = { token: 'x', fetch: fakeFetch, now: () => NOW, cacheGet: async k => store.get(k) || null, cacheSet: async (k, d) => { store.set(k, { at: NOW, data: d }); } };
ok(!TM.hasKey({ fetch: fakeFetch }) && TM.hasKey(deps), 'Sin clave el servidor responde «sinClave» (no llama a TMDB)');
const c = await TM.lista(deps, { lista: 'cines' });
ok(c.items.map(x => x.id).join() === '1,2', 'En cines: sin duplicados y sin títulos que se estrenan después de la próxima semana · ' + c.items.map(x => x.t).join(', '));
const q0 = calls.find(x => x.path === '/3/movie/now_playing')?.q;
ok(q0?.region === 'CO' && q0?.language === 'es-CO', 'Consulta con región CO e idioma es-CO');
ok(calls.every(x => x.auth === 'Bearer x' && !x.q.api_key), 'La clave viaja en el encabezado (no en la URL)');
ok(c.items[0].p === 'https://image.tmdb.org/t/p/w342/p1.jpg' && c.items[0].r === 7.3 && c.items[0].g[0] === 'Acción', 'Tarjeta: póster, calificación (7,3) y género en español');
const pr = await TM.lista(deps, { lista: 'proximos' });
ok(pr.items.map(x => x.t).join() === 'Pronto D,Pronto C', 'Próximos estrenos: solo futuros, ordenados por fecha');
const terror = await TM.lista(deps, { lista: 'proximos', genero: 27 });
ok(terror.items.length === 1 && terror.items[0].t === 'Pronto C', 'Filtro por género');
const pl = await TM.lista(deps, { lista: 'plataformas', medio: 'serie', proveedor: 8, genero: 18, orden: 'nota' });
const dq = calls.find(x => x.path === '/3/discover/tv')?.q;
ok(dq?.watch_region === 'CO' && dq?.with_watch_providers === '8' && dq?.with_genres === '18' && dq?.sort_by === 'vote_average.desc' && /flatrate/.test(dq?.with_watch_monetization_types), 'Plataformas: región CO, proveedor, género y orden van a TMDB');
ok(pl.items[0]?.m === 'tv' && pl.generos.some(g => g.n === 'Drama'), 'Series con sus géneros de TV');
const tr = await TM.lista(deps, { lista: 'tendencias' });
ok(tr.items.length === 1 && tr.items[0].t === 'Tend', 'Tendencias sin personas');
const n0 = calls.length; await TM.lista(deps, { lista: 'cines' });
ok(calls.length === n0, 'Caché: la segunda consulta no vuelve a llamar a TMDB');
const f = await TM.ficha(deps, { id: 1, m: 'movie' }, async k => k !== 'ESbbbbbbbbb');
ok(f.trailers[0]?.key === 'ENaaaaaaaaa', 'Tráiler: si el oficial en español no se puede insertar, usa el siguiente oficial');
const f2 = await TM.ficha(deps, { id: 1, m: 'movie' }, async () => true);
ok(f2.trailers[0]?.key === 'ESbbbbbbbbb' && f2.trailers[0].lang === 'Español', 'Tráiler oficial en español primero; nunca Vimeo ni «Featurette»');
ok(f.s === 'Una sinopsis en español.' && f.cert === '12' && f.fCO === '2026-11-20' && f.rt === 128 && f.dir[0] === 'Dir A', 'Ficha: sinopsis, clasificación y estreno en Colombia, duración y director');
ok(f.donde.length === 2 && f.donde[0].n === 'Netflix' && f.donde[0].url === 'https://www.netflix.com/co/' && f.donde[0].tipo === 'Suscripción' && f.donde[1].tipo === 'Alquiler' && !f.donde.some(x => x.n === 'Hulu'), 'Dónde verla: solo Colombia, con botón a la plataforma');
ok(f.jw === 'https://www.themoviedb.org/movie/1/watch?locale=CO', 'Enlace de JustWatch/TMDB para más opciones');
const g = await TM.ficha(deps, { id: 2, m: 'movie' });
ok(g.s === 'Sinopsis de España.' && g.sLang === 'es', 'Sin sinopsis es-CO: usa otra variante en español');
// Fallo de TMDB: se sirve la última copia
const bad = { ...deps, fetch: async () => new Response('x', { status: 503 }), now: () => NOW + 7 * 3600e3 };
const old = await TM.lista(bad, { lista: 'cines' }).catch(e => ({ err: e.message }));
ok(old.items?.length === 2, 'Si TMDB no responde, se muestra la última cartelera guardada');
console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
