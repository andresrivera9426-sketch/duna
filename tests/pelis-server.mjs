// Lógica del servidor de "Películas completas gratis" (supabase/functions/descubrir/pelis.ts) con páginas simuladas con la
// forma real de YouTube y TMDB (sin red). node tests/pelis-server.mjs
import { build } from 'esbuild';
await build({ entryPoints: ['supabase/functions/descubrir/pelis.ts'], bundle: true, outfile: '/tmp/pelis-test.mjs', format: 'esm', platform: 'neutral', logLevel: 'error' });
const PL = await import('/tmp/pelis-test.mjs?' + Date.now());
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const CH = PL.CANALES[0].id, OTRO = 'UC' + 'x'.repeat(22);
// Listados: lockupViewModel como los entrega YouTube
const lock = (id, t, len, { type = 'VIDEO', owner = '', hace = 'hace 2 d' } = {}) => `"lockupViewModel":{"contentImage":{"thumbnailViewModel":{"overlays":[{"thumbnailBottomOverlayViewModel":{"badges":[{"thumbnailBadgeViewModel":{"text":"${len}"}}]}}]}},"metadata":{"lockupMetadataViewModel":{"title":{"content":"${t}"},"image":{"decoratedAvatarViewModel":{"rendererContext":{"commandContext":{"onTap":{"innertubeCommand":{"browseEndpoint":{"browseId":"${owner}"}}}}}}},"metadata":{"contentMetadataViewModel":{"metadataRows":[{"metadataParts":[{"text":{"content":"${hace}"}}]}]}}}},"contentId":"${id}","contentType":"LOCKUP_CONTENT_TYPE_${type}"}`;
const L = PL.lockups('x' + lock('aaaaaaaaaaa', 'Te amaré eternamente con JEREMY IRONS y OLGA KURYLENKO - Película completa en español', '2:02:13', { hace: 'hace 3 sem.' }) + lock('PLlista', 'Películas de Terror', '', { type: 'PLAYLIST' }));
ok(L.length === 2 && L[0].len === 7333 && L[0].type === 'video' && L[1].type === 'playlist' && L[0].hace === 'hace 3 sem.', 'Lee videos y listas del listado (duración, tipo, fecha relativa)');
ok(PL.limpio(L[0].t).t === 'Te amaré eternamente' && PL.limpio('Secuestro (1998) | PELÍCULA COMPLETA | Acción').y === 1998 && PL.limpio('Trueno Silencioso (Pelicula Completa)').t === 'Trueno Silencioso', 'Limpia títulos («con ACTORES», «Película completa», año)');
const now = Date.parse('2026-12-03T20:00:00Z');
ok(PL.aprox('hace 3 sem.', now) === '2026-11-12' && PL.aprox('hace 8 a', now).startsWith('2018') && PL.aprox('hace 1 m', now) === '2026-11-03', 'Fechas relativas abreviadas de YouTube');
const di = PL.descInfo('Mira la película completa gratis\n\nSinopsis: Con Olga Kurylenko y Jeremy Irons. Una joven descubre mensajes.\n\nDirector: Giuseppe Tornatore\nTítulo original: Correspondence aka La corrispondenza\n\nSuscríbete');
ok(di.s === 'Una joven descubre mensajes.' && di.to === 'Correspondence' && di.dir === 'Giuseppe Tornatore', 'Ficha del video: sinopsis, título original y dirección');
// Página del video: ytInitialPlayerResponse
const watch = ({ status = 'OK', embed = true, len = 5400, ch = CH, countries = ['CO', 'MX'], live = false, t = 'Una película - Película completa' } = {}) =>
  `<script>var ytInitialPlayerResponse = {"responseContext":{},"playabilityStatus":{"status":"${status}"${embed ? ',"playableInEmbed":true' : ''}},"videoDetails":{"videoId":"v","title":"${t}","lengthSeconds":"${len}","channelId":"${ch}","shortDescription":"Sinopsis: Algo pasa en la ciudad.\\nTítulo original: Some Film","isLiveContent":${live}},"microformat":{"playerMicroformatRenderer":{"availableCountries":[${countries.map(c => `"${c}"`).join(',')}],"publishDate":"2026-11-20T00:00:00-08:00"}}};</script>`;
const mk = (pages, oembed = true) => ({ fetch: async url => { for (const [re, body] of pages) if (re.test(url)) return body === 429 ? new Response('no', { status: 429 }) : new Response(body); if (/oembed/.test(url)) return new Response('{}', { status: oembed ? 200 : 401 }); return new Response('', { status: 404 }); },
  head: {}, cacheGet: async () => null, cacheSet: async () => {}, tmdb: null, now: () => now });
const cand = { t: 'Una película - Película completa en español', len: 5400, pa: '2026-11-19' };
const casos = [['completa y disponible', {}, true, ''], ['no disponible en Colombia', { countries: ['US', 'CA'] }, false, 'no disponible en Colombia'], ['restringida por edad', { status: 'LOGIN_REQUIRED', embed: false }, false, 'restringido por edad'],
  ['de otro canal', { ch: OTRO }, false, 'otro canal'], ['de menos de 60 min', { len: 3500 }, false, 'menos de 60 min'], ['en vivo', { live: true }, false, 'en vivo'], ['tráiler', { t: 'Tráiler oficial' }, false, 'no es película']];
for (const [n, o, want, why] of casos) { const r = await PL.revisar(mk([[/watch\?v=/, watch(o)]]), PL.CANALES[0], 'v1234567890', cand); ok(r.ok === want && (r.why || '') === why && (!want || (r.nivel === 'completa' && r.s === 'Algo pasa en la ciudad.' && r.pub.startsWith('2026-11-20'))), `Revisión completa: ${n} → ${want ? 'entra' : 'no entra (' + why + ')'}`); }
const r429 = await PL.revisar(mk([[/watch\?v=/, 429]]), PL.CANALES[0], 'v1234567891', cand);
ok(r429.ok && r429.nivel === 'basica' && r429.pub === '2026-11-19', 'Si YouTube pide pausa (429): revisión básica con el listado oficial + oEmbed, que no se muestra hasta completarse');
const rNo = await PL.revisar(mk([[/watch\?v=/, 429]], false), PL.CANALES[0], 'v1234567892', cand, false);
ok(!rNo.ok && rNo.why === 'no se puede insertar', 'Sin permiso para insertar (oEmbed 401) → no entra');
// Catálogo: solo las revisadas por completo, más recientes primero, conteo por género y canal
const store = new Map([['pel:ch:' + CH, { at: now, data: { vids: { a1: { t: 'A', len: 5400, g: ['Terror'], o: 0 }, b2: { t: 'B', len: 5400, g: ['Terror'], o: 1 }, c3: { t: 'C', len: 5400, g: ['Drama'], o: 2 }, d4: { t: 'D', len: 5400, g: ['Terror'], o: 3 } } } }],
  ['pel:ver', { at: now, data: { a1: { ok: true, nivel: 'completa', len: 5400, pub: '2026-11-01', t: 'A', lang: 'es' }, b2: { ok: true, nivel: 'completa', len: 6000, pub: '2026-11-20', t: 'B', lang: 'es' }, c3: { ok: true, nivel: 'basica', len: 5400, pub: '', t: 'C', lang: 'es' }, d4: { ok: false, why: 'no disponible en Colombia' } } }]]);
const cat = await PL.catalogo({ ...mk([]), cacheGet: async k => store.get(k) || null });
ok(cat.total === 2 && cat.items[0].v === 'b2' && cat.items[1].v === 'a1' && cat.pendientes === 1, 'Catálogo: solo las revisadas por completo, más recientes primero (la básica queda pendiente)');
ok(cat.items[0].i === 'https://i.ytimg.com/vi/b2/hqdefault.jpg' && cat.items[0].cn === PL.CANALES[0].n && cat.items[0].de, 'Cada película lleva miniatura oficial y la atribución del canal');
console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
