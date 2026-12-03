// Películas completas gratis (INV-6c): películas enteras publicadas en YouTube por los dueños de los derechos o su distribuidor
// oficial. El servidor lee las páginas públicas de cada canal (videos recientes y listas por género), revisa cada video en su
// página (canal dueño, más de 60 min, disponible en Colombia, se puede insertar, sin restricción de edad, no es en vivo) y lo
// completa con TMDB cuando hay coincidencia segura. Todo queda en cartelera_cache y se renueva solo: canales cada 12 h, cada
// video se vuelve a revisar cada 7 días. La app solo recibe la lista ya revisada.
import { tm, type Deps as TDeps } from './tmdb.ts';
export type PDeps = { fetch: typeof fetch; head: Record<string, string>; cacheGet: (k: string) => Promise<{ at: number; data: any } | null>; cacheSet: (k: string, data: any) => Promise<void>; tmdb?: TDeps | null; now?: () => number };
export type Canal = { id: string; n: string; h: string; de: string; lang: 'es' | 'en' | 'auto'; web?: string; prueba: string };
// Evidencia revisada el 3 dic 2026 (detalle en el reporte). Solo canales del titular o de su distribuidor oficial.
export const CANALES: Canal[] = [
  { id: 'UCgb9jxqqbAIeQ2XJa7L2JsA', n: 'Filmelier TV LATAM', h: '@FilmelierTVLT', de: 'Sofá Digital (distribuidora)', lang: 'es', web: 'https://www.filmelier.com/mx', prueba: 'Canal verificado; enlaza filmelier.com; “parte del Grupo Sofá Digital”' },
  { id: 'UCzmWjMOI7_ycJ3JFAXSrM7A', n: 'Adrenalina Pura TV Latam', h: '@AdrenalinaPuraTVLT', de: 'Sofá Digital (distribuidora)', lang: 'es', web: 'https://www.adrenalinapura.com/', prueba: 'Enlazado desde filmelier.com y desde Filmelier TV LATAM' },
  { id: 'UC5ZhmzvHIy0DR2vGKr-Svyg', n: 'Cinépolis Channel', h: '@CinepolisChannelLatam', de: 'Cinépolis con Sofá Digital', lang: 'es', prueba: 'Canal de Cinépolis operado por Sofá Digital (copyright@sofadigital.com)' },
  { id: 'UC9dGn8uPQL5T-6GyK0UXMfw', n: 'Popcornflix Español', h: '@popcornflixespanol', de: 'Popcornflix (Screen Media)', lang: 'es', web: 'https://www.popcornflix.com/', prueba: 'Canal en español destacado por el canal verificado de Popcornflix' },
  { id: 'UCVFYikepF-avelvuIaQ_lHA', n: 'Popcornflix', h: '@Popcornflix', de: 'Popcornflix (Screen Media)', lang: 'auto', web: 'https://www.popcornflix.com/', prueba: 'Canal verificado; enlaza popcornflix.com' },
  { id: 'UC8IHAQMuiJdY6ALuhG7iU8Q', n: 'FilmRise Movies', h: '@FilmRiseMovies', de: 'FilmRise (distribuidora)', lang: 'en', web: 'https://www.filmrise.com/', prueba: 'Canal verificado; enlaza filmrise.com; “operated by FilmRise”' },
];
const H = 3600e3, D = 24 * H;
const GEN: [RegExp, string][] = [[/comedia rom|romantic com/i, 'Comedia romántica'], [/acci[oó]n|action/i, 'Acción'], [/suspenso|thriller|misterio|mystery/i, 'Suspenso'],
  [/terror|horror|creature|monster|halloween/i, 'Terror'], [/comedia|comed/i, 'Comedia'], [/rom[aá]n|romance|pasi[oó]n/i, 'Romance'], [/drama/i, 'Drama'], [/aventura|adventure/i, 'Aventura'],
  [/animaci[oó]n|animation/i, 'Animación'], [/familia|family|niños|kids/i, 'Familiar'], [/ciencia ficci|sci.?fi/i, 'Ciencia ficción'], [/fantas/i, 'Fantasía'], [/document/i, 'Documental'],
  [/guerra|\bwar\b/i, 'Bélica'], [/western/i, 'Western'], [/navidad|holiday|christmas/i, 'Navidad'], [/mexican/i, 'Cine mexicano'], [/crime|crimen|policia/i, 'Crimen'],
  [/true stor|historias reales|vida real|biogr/i, 'Historias reales'], [/disaster|desastre/i, 'Desastres']];
const genOf = (t: string) => GEN.filter(([r]) => r.test(t)).map(([, g]) => g);
// TMDB → los mismos nombres
const TMG: Record<number, string> = { 28: 'Acción', 12: 'Aventura', 16: 'Animación', 35: 'Comedia', 80: 'Crimen', 99: 'Documental', 18: 'Drama', 10751: 'Familiar', 14: 'Fantasía', 36: 'Historias reales', 27: 'Terror', 9648: 'Suspenso', 10749: 'Romance', 878: 'Ciencia ficción', 53: 'Suspenso', 10752: 'Bélica', 37: 'Western' };
const NO_PELI = /\b(parte|part)\s*\d|\bepisod|cap[ií]tulo|temporada|\bseason\b|miniseri|tr[aá]iler|teaser|\bclip\b|#shorts/i;
const unj = (s: string) => { try { return JSON.parse('"' + s + '"'); } catch { return s; } };
// "hace 3 semanas" → fecha aproximada (solo para ordenar las que aún no tienen la fecha exacta)
export function aprox(hace: string, now: number) { // YouTube abrevia: "hace 2 sem.", "hace 1 m", "hace 8 a"
  const m = hace.match(/hace (\d+) (\S+)/); if (!m) return '';
  const w = m[2].toLowerCase();
  const u = /^sem/.test(w) ? 7 * D : /^(min|seg|s$)/.test(w) ? 60e3 : /^h/.test(w) ? H : /^d/.test(w) ? D : /^m/.test(w) ? 30 * D : /^a/.test(w) ? 365 * D : 0;
  return u ? new Date(now - +m[1] * u).toISOString().slice(0, 10) : '';
}
const secs = (t: string) => t.split(':').reduce((a, x) => a * 60 + +x, 0);
// Elementos (videos o listas) de una página de YouTube, sin interpretar el JSON completo
export function lockups(html: string) {
  const out: { id: string; type: string; t: string; len: number; owner: string; hace: string }[] = [];
  const parts = html.split('"lockupViewModel":{');
  for (let i = 1; i < parts.length; i++) {
    const s = parts[i];
    const id = s.match(/"contentId":"([\w-]+)"/)?.[1]; if (!id) continue;
    out.push({ id, type: (s.match(/"contentType":"LOCKUP_CONTENT_TYPE_(\w+)"/)?.[1] || '').toLowerCase(), t: unj(s.match(/"title":\{"content":"((?:[^"\\]|\\.)*)"/)?.[1] || ''),
      len: secs(s.match(/"thumbnailBadgeViewModel":\{"text":"(\d{1,2}:\d{2}(?::\d{2})?)"/)?.[1] || '0'), hace: unj(s.match(/"content":"(hace \d+ [^"]{1,20})"/)?.[1] || ''), owner: s.match(/"browseEndpoint":\{"browseId":"(UC[\w-]{22})"/)?.[1] || '' });
  }
  return out;
}
// Datos del reproductor en la página del video
export function playerInfo(html: string) {
  const i = html.indexOf('ytInitialPlayerResponse'); if (i < 0) return null;
  const s = html.slice(i, i + 900000);
  const vd = s.slice(Math.max(0, s.indexOf('"videoDetails":{')), Math.max(0, s.indexOf('"videoDetails":{')) + 20000);
  const ac = s.match(/"availableCountries":\[([^\]]*)\]/)?.[1];
  return { status: s.match(/"playabilityStatus":\{"status":"(\w+)"/)?.[1] || '', embed: /"playableInEmbed":true/.test(s.slice(0, 60000)),
    len: +(vd.match(/"lengthSeconds":"(\d+)"/)?.[1] || 0), ch: vd.match(/"channelId":"(UC[\w-]{22})"/)?.[1] || '', live: /"isLiveContent":true/.test(vd) || /"isLive":true/.test(vd),
    t: unj(vd.match(/"title":"((?:[^"\\]|\\.)*)"/)?.[1] || ''), desc: unj(vd.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/)?.[1] || ''),
    co: ac == null ? null : ac.includes('"CO"'), paises: ac == null ? 0 : (ac.match(/"/g) || []).length / 2, pub: s.match(/"publishDate":"([^"]+)"/)?.[1] || '' };
}
// "Te amaré eternamente con JEREMY IRONS - Película completa…" → "Te amaré eternamente"
export function limpio(t: string) {
  let x = t.replace(/\s*[|｜].*$/, '').replace(/\s+[-–—]\s*(pel[ií]cula|full movie|movie|completa).*$/i, '').replace(/\s*[-–—]\s*Pel[ií]cula.*$/i, '')
    .replace(/\s*\((pel[ií]cula|full movie)[^)]*\)/i, '').replace(/\s+con\s+[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ.'’-]+(?:\s+[A-ZÁÉÍÓÚÑ.'’-]+)*(?:\s+y\s+[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ.'’-]+(?:\s+[A-ZÁÉÍÓÚÑ.'’-]+)*)?\s*$/, '').replace(/^[A-Z0-9 '’!?,.-]{6,}!\s+/, '');
  const y = x.match(/\s*\((\d{4})\)\s*$/); if (y) x = x.slice(0, y.index);
  return { t: x.trim() || t.trim(), y: y ? +y[1] : null };
}
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// Ficha del video: "Sinopsis: …", "Título original: …", "Director: …" (Sofá Digital) o el primer párrafo (Popcornflix, FilmRise)
export function descInfo(desc: string) {
  const g = (k: string) => desc.match(new RegExp(k + '\\s*:\\s*([^\\n]+)', 'i'))?.[1]?.trim() || '';
  let s = g('Sinopsis'); if (!s) s = desc.split(/\n\s*\n/).map(p => p.trim()).find(p => p.length > 60 && !/https?:|suscr[ií]b|subscribe|popcornflix\.com/i.test(p)) || '';
  s = s.replace(/^Con [^.]{3,80}\.\s*/, '');
  return { s: s.slice(0, 600), to: g('T[ií]tulo original').replace(/\s+aka\s+.*$/i, ''), dir: g('Director'), y: +(g('Liberado').match(/\d{4}/)?.[0] || 0) || null };
}
async function page(d: PDeps, url: string) { const r = await d.fetch(url, { headers: d.head, signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error('YouTube ' + r.status); return r.text(); }
async function pool<T>(xs: T[], n: number, f: (x: T) => Promise<void>) { const q = [...xs]; await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => { while (q.length) { await f(q.shift()!).catch(() => {}); } })); }
// Canal: videos recientes + listas de películas (por género) → candidatos con su género
async function leerCanal(d: PDeps, c: Canal) {
  const vids: Record<string, { t: string; len: number; g: string[]; o: number; pa?: string }> = {};
  const add = (x: { id: string; t: string; len: number; owner: string; hace: string }, g: string[], o: number) => {
    if (x.owner && x.owner !== c.id) return; if (x.len && x.len <= 3600) return; if (NO_PELI.test(x.t)) return;
    const v = vids[x.id] ||= { t: x.t, len: x.len, g: [], o }; if (x.hace && !v.pa) v.pa = aprox(x.hace, Date.now()); v.o = Math.min(v.o, o); for (const k of g) if (!v.g.includes(k)) v.g.push(k);
  };
  const [vh, ph] = await Promise.all([page(d, `https://www.youtube.com/channel/${c.id}/videos`), page(d, `https://www.youtube.com/channel/${c.id}/playlists`).catch(() => '')]);
  lockups(vh).filter(x => x.type === 'video').forEach((x, i) => add({ ...x, owner: c.id }, [], i));
  const pls = lockups(ph).filter(x => x.type === 'playlist' && !/tr[aá]iler|miniseri|episod|season|temporada|shorts/i.test(x.t))
    .map(x => ({ ...x, g: genOf(x.t), nuevo: /lanzamiento|nuevo|new|recient/i.test(x.t) })).filter(x => x.g.length || x.nuevo || /funci[oó]n|favorit|top|recomienda|original|mexican/i.test(x.t))
    .sort((a, b) => +b.nuevo - +a.nuevo).slice(0, 10);
  await pool(pls, 2, async p => { lockups(await page(d, 'https://www.youtube.com/playlist?list=' + p.id)).filter(x => x.type === 'video').forEach((x, i) => add(x, p.g, (p.nuevo ? 0 : 40) + i)); });
  return { vids, listas: pls.length };
}
async function oembedOk(d: PDeps, v: string) { return (await d.fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + v)}`, { headers: d.head, signal: AbortSignal.timeout(6000) })).ok; }
// TMDB: solo si el título (o el título original) coincide y la duración cuadra
async function enriquecer(d: PDeps, t: string, to: string, y: number | null, len: number, lang: string) {
  if (!d.tmdb) return null;
  const tries = [...new Set([to, t].filter(Boolean))];
  for (const q of tries) {
    const r = await tm(d.tmdb, '/search/movie', { query: q, language: lang === 'en' ? 'en-US' : 'es-MX', include_adult: 'false', year: y || undefined });
    const nq = norm(q), cands = (r.results || []).filter((x: any) => [x.title, x.original_title].some(z => norm(z || '') === nq)).slice(0, 3);
    for (const c of cands) {
      const m = await tm(d.tmdb, '/movie/' + c.id, { language: 'es-MX' });
      const rt = (m.runtime || 0) * 60; if (rt ? Math.abs(rt - len) > Math.max(900, len * 0.15) : cands.length > 1) continue;
      return { id: m.id, p: m.poster_path ? 'https://image.tmdb.org/t/p/w342' + m.poster_path : null, b: m.backdrop_path ? 'https://image.tmdb.org/t/p/w780' + m.backdrop_path : null,
        s: String(m.overview || '').slice(0, 700), r: m.vote_count >= 10 ? Math.round(m.vote_average * 10) / 10 : null, v: m.vote_count || 0, y: +(m.release_date || '').slice(0, 4) || null,
        g: (m.genres || []).map((g: any) => TMG[g.id]).filter(Boolean), to: m.original_title || '', dir: '' };
    }
  }
  return null;
}
// YouTube limita a los servidores que piden muchas páginas: si responde 429 se pausa la revisión completa un rato
let pausaHasta = 0;
async function watchPage(d: PDeps, v: string) {
  if ((d.now || Date.now)() < pausaHasta) return '';
  const r = await d.fetch('https://www.youtube.com/watch?v=' + v, { headers: d.head, signal: AbortSignal.timeout(12000) }).catch(() => null);
  if (!r || r.status === 429 || !r.ok) { if (r?.status === 429) pausaHasta = (d.now || Date.now)() + 45 * 60e3; await r?.body?.cancel().catch(() => {}); return ''; }
  return r.text();
}
// Revisión completa (página del video: canal, duración, Colombia, edad, insertable) y, si YouTube no la entrega, revisión
// básica (canal y duración del listado oficial del canal + oEmbed: el video es público y su dueño permite insertarlo).
export async function revisar(d: PDeps, c: Canal, v: string, cand: { t: string; len: number; pa?: string }, completa = true) {
  const now = (d.now || Date.now)();
  const p = completa ? playerInfo(await watchPage(d, v)) : null;
  if (p && p.ch) {
    const why = p.ch !== c.id ? 'otro canal' : p.live ? 'en vivo' : p.len <= 3600 ? 'menos de 60 min' : p.co === false ? 'no disponible en Colombia' : p.status === 'LOGIN_REQUIRED' ? 'restringido por edad'
      : NO_PELI.test(p.t) ? 'no es película' : (p.embed || (p.co === true && await oembedOk(d, v).catch(() => false))) ? '' : 'no se puede insertar';
    if (why) return { ok: false, why, at: now, nivel: 'completa' };
    const t = cand.t || p.t, di = descInfo(p.desc), l = limpio(t); // título como lo muestra YouTube en español (Colombia)
    const lang = c.lang === 'auto' ? (/pel[ií]cula|español|espanol/i.test(t) ? 'es' : 'en') : c.lang;
    const tmx = await enriquecer(d, l.t, di.to, l.y || di.y, p.len, lang).catch(() => null);
    return { ok: true, nivel: 'completa', at: now, len: p.len, pub: p.pub, t: l.t, yt: t, lang, s: di.s, dir: di.dir, to: di.to, y: l.y || di.y, co: p.co, tm: tmx };
  }
  if (!cand.len || cand.len <= 3600 || !cand.t || NO_PELI.test(cand.t)) return { ok: false, why: 'sin datos', at: now };
  const emb = await oembedOk(d, v).catch(() => null);
  if (emb === null) return { ok: false, why: 'sin datos', at: now };
  if (!emb) return { ok: false, why: 'no se puede insertar', at: now, nivel: 'basica' };
  const l = limpio(cand.t), lang = c.lang === 'auto' ? (/pel[ií]cula|español|espanol/i.test(cand.t) ? 'es' : 'en') : c.lang;
  const tmx = await enriquecer(d, l.t, '', l.y, cand.len, lang).catch(() => null);
  return { ok: true, nivel: 'basica', at: now, len: cand.len, pub: cand.pa || '', t: l.t, yt: cand.t, lang, s: '', dir: '', to: '', y: l.y, co: null, tm: tmx };
}
// Trabajo de fondo: renueva canales vencidos y revisa videos pendientes (los más nuevos primero, alternando canales)
let busy = false;
export async function mantener(d: PDeps, o: { canales?: number; videos?: number; completas?: number; conc?: number } = {}) {
  if (busy) return { ocupado: true }; busy = true;
  const now = (d.now || Date.now)(), rep = { canales: 0, revisados: 0, ok: 0, completas: 0, mejoradas: 0 };
  try {
    const chs = await Promise.all(CANALES.map(async c => ({ c, x: await d.cacheGet('pel:ch:' + c.id).catch(() => null) })));
    const viejos = chs.filter(z => !z.x || now - z.x.at > 12 * H).slice(0, o.canales ?? 2);
    // Se suman a los candidatos anteriores: YouTube esconde en los listados lo que no está disponible en el país del servidor,
    // así que un video que ya no aparece no se borra aquí; la revisión semanal de cada video decide si sigue disponible.
    await pool(viejos, 3, async z => { const r = await leerCanal(d, z.c); if (Object.keys(r.vids).length) { const prev = z.x?.data?.vids || {};
      for (const [v, x] of Object.entries<any>(prev)) if (!r.vids[v]) r.vids[v] = x; else { r.vids[v].pa ||= x.pa; for (const g of x.g || []) if (!r.vids[v].g.includes(g)) r.vids[v].g.push(g); }
      await d.cacheSet('pel:ch:' + z.c.id, r); z.x = { at: now, data: r }; rep.canales++; } });
    const ver = (await d.cacheGet('pel:ver').catch(() => null))?.data || {};
    const ttl = (e: any) => e.ok ? (e.nivel === 'basica' ? D : 7 * D) : e.why === 'sin datos' ? 2 * H : 10 * D; // las básicas se completan al día siguiente
    const colas = chs.map(z => Object.entries(z.x?.data?.vids || {}).filter(([v]) => !ver[v] || now - ver[v].at > ttl(ver[v])).sort((a: any, b: any) => a[1].o - b[1].o).map(([v, x]) => ({ c: z.c, v, x: x as any })));
    const lista: any[] = []; for (let i = 0; lista.length < (o.videos ?? 30) && colas.some(q => q.length); i++) for (const q of colas) { const e = q.shift(); if (e && lista.length < (o.videos ?? 30)) lista.push(e); }
    let completas = o.completas ?? 4; // pocas páginas de video por vez, de una en una
    await pool(lista, o.conc ?? 3, async e => { const full = completas-- > 0; const r: any = await revisar(d, e.c, e.v, e.x, full); rep.revisados++;
      const prev = ver[e.v];
      // Si una ya revisada por completo no se pudo volver a revisar (YouTube pidió pausa), se conserva y se reintenta en 2 h
      if (prev?.nivel === 'completa' && prev.ok && r.nivel !== 'completa' && (r.ok || r.why === 'sin datos')) prev.at = now - 7 * D + 2 * H; else ver[e.v] = r;
      if (ver[e.v].ok) rep.ok++; if (ver[e.v].nivel === 'completa') rep.completas++; });
    // Completar las de revisión básica (Colombia y edad), las más nuevas primero, mientras YouTube no pida pausa
    const mejorar = chs.flatMap(z => Object.keys(z.x?.data?.vids || {}).filter(v => ver[v]?.ok && ver[v].nivel === 'basica' && !lista.some(e => e.v === v)).map(v => ({ c: z.c, v, x: z.x!.data.vids[v] })))
      .sort((a, b) => (ver[b.v].pub || '').localeCompare(ver[a.v].pub || '')).slice(0, Math.max(0, completas));
    for (const e of mejorar) { if ((d.now || Date.now)() < pausaHasta) break; const r = await revisar(d, e.c, e.v, e.x, true); if (r.nivel === 'completa') { ver[e.v] = r; rep.mejoradas++; } }
    if (lista.length || rep.mejoradas) await d.cacheSet('pel:ver', ver);
    return { ...rep, pendientes: colas.reduce((a, q) => a + q.length, 0) };
  } finally { busy = false; }
}
// Lista para la app
export async function catalogo(d: PDeps) {
  const [chs, verC] = await Promise.all([Promise.all(CANALES.map(async c => ({ c, x: await d.cacheGet('pel:ch:' + c.id).catch(() => null) }))), d.cacheGet('pel:ver').catch(() => null)]);
  const ver = verC?.data || {}; const items: any[] = []; const seen = new Set<string>();
  let pend = 0;
  for (const { c, x } of chs) for (const [v, cand] of Object.entries<any>(x?.data?.vids || {})) {
    const e = ver[v]; if (!e || (e.ok && e.nivel === 'basica')) { pend++; continue; } if (!e.ok || seen.has(v)) continue; seen.add(v); // solo las revisadas por completo (Colombia, edad, insertable)
    const t = e.tm;
    items.push({ v, t: e.t, yt: e.yt, c: c.id, cn: c.n, de: c.de, lang: e.lang, min: Math.round(e.len / 60), pub: e.pub || '', nivel: e.nivel || 'completa', o: cand.o, y: t?.y || e.y || null,
      g: [...new Set([...(cand.g || []), ...(t?.g || [])])].slice(0, 4), p: t?.p || null, i: `https://i.ytimg.com/vi/${v}/hqdefault.jpg`, b: t?.b || null,
      s: t?.s || e.s || '', r: t?.r ?? null, votos: t?.v || 0, tmdb: t?.id || null, to: t?.to || e.to || '', dir: e.dir || '' });
  }
  items.sort((a, b) => (b.pub || '').localeCompare(a.pub || '') || a.o - b.o); // más recientes primero (las de revisión básica aún sin fecha, por orden del canal)
  const cnt = (k: (x: any) => string[]) => { const m: Record<string, number> = {}; for (const x of items) for (const g of k(x)) m[g] = (m[g] || 0) + 1; return m; };
  const gm = cnt(x => x.g), cm = cnt(x => [x.c]);
  return { items, total: items.length, pendientes: pend, generos: Object.entries(gm).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).map(([n, k]) => ({ n, k })),
    canales: CANALES.map(c => ({ id: c.id, n: c.n, de: c.de, h: c.h, web: c.web || null, k: cm[c.id] || 0 })).filter(c => c.k),
    actualizado: Math.max(0, ...chs.map(z => z.x?.at || 0), verC?.at || 0) || null };
}
