// DUNA · Descubrir: noticias y videos desde fuentes públicas y gratuitas (RSS oficiales de cada medio, feeds RSS de canales
// de YouTube y de Vimeo). El servidor lee los feeds (los navegadores no pueden por CORS), los normaliza y los guarda en memoria
// unos minutos. No se guarda nada en la base de datos salvo el contador de uso por persona (public.rl_take).
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as TM from './tmdb.ts';
import * as PL from './pelis.ts';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const UA = 'Mozilla/5.0 (compatible; DUNA-Lector/1.0; +https://andresrivera9426-sketch.github.io/duna/)';
type Src = [string, string]; // [nombre del medio, url del feed]
const ARC = (host: string, cat = '') => `https://www.${host}/arc/outboundfeeds/rss/${cat ? 'category/' + cat + '/' : ''}?outputType=xml`;
const EP = (s: string) => `https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/section/${s}/portada`;
const IB = (c: string) => `https://www.infobae.com/arc/outboundfeeds/rss/category/${c}/`;
const NEWS: Record<string, Src[]> = {
  colombia: [['El Tiempo', 'https://www.eltiempo.com/rss/colombia.xml'], ['El Tiempo', 'https://www.eltiempo.com/rss/politica.xml'], ['Semana', ARC('semana.com', 'nacion')],
    ['Infobae Colombia', IB('colombia')], ['Caracol Radio', 'https://caracol.com.co/arc/outboundfeeds/rss/?outputType=xml'], ['El Universal', ARC('eluniversal.com.co')]],
  mundo: [['BBC Mundo', 'https://feeds.bbci.co.uk/mundo/rss.xml'], ['DW Español', 'https://rss.dw.com/xml/rss-sp-all'], ['France 24', 'https://www.france24.com/es/rss'],
    ['El País', EP('internacional')], ['El Tiempo', 'https://www.eltiempo.com/rss/mundo.xml'], ['Semana', ARC('semana.com', 'mundo')]],
  deportes: [['El Tiempo', 'https://www.eltiempo.com/rss/deportes.xml'], ['Semana', ARC('semana.com', 'deportes')], ['Marca Colombia', 'https://e00-marca.uecdn.es/rss/futbol/colombia.xml'],
    ['Infobae', IB('deportes')], ['El País', EP('deportes')]],
  tecnologia: [['Xataka Colombia', 'https://www.xataka.com.co/feedburner.xml'], ['El Tiempo Tecnósfera', 'https://www.eltiempo.com/rss/tecnosfera.xml'], ['Enter.co', 'https://www.enter.co/feed/'],
    ['Hipertextual', 'https://hipertextual.com/feed'], ['BBC Mundo', 'https://feeds.bbci.co.uk/mundo/temas/tecnologia/rss.xml'], ['Semana', ARC('semana.com', 'tecnologia')]],
  economia: [['Portafolio', 'https://www.portafolio.co/rss/economia.xml'], ['La República', 'https://www.larepublica.co/rss/'], ['El Tiempo', 'https://www.eltiempo.com/rss/economia.xml'],
    ['Semana', ARC('semana.com', 'economia')], ['BBC Mundo', 'https://feeds.bbci.co.uk/mundo/temas/economia/rss.xml'], ['El País', EP('economia')]],
  entretenimiento: [['El Tiempo', 'https://www.eltiempo.com/rss/cultura_entretenimiento.xml'], ['El Tiempo', 'https://www.eltiempo.com/rss/cultura_cine-y-tv.xml'], ['Semana Gente', ARC('semana.com', 'gente')],
    ['Infobae', IB('entretenimiento')], ['El País', EP('cultura')]],
  regional: [['Mi Putumayo', 'https://www.miputumayo.com.co/feed/'], ['La Nación (Huila)', 'https://www.lanacion.com.co/feed/'], ['Eje21 (Eje Cafetero)', 'https://www.eje21.com.co/feed/'], ['El Universal (Caribe)', ARC('eluniversal.com.co')]],
};
const YT = (id: string) => 'https://www.youtube.com/feeds/videos.xml?channel_id=' + id;
const VIDEOS: Record<string, Src[]> = {
  noticias: [['Noticias Caracol', YT('UC2Xq2PK-got3Rtz9ZJ32hLQ')], ['Noticias RCN', YT('UCnr6pbeXJmkNQJ9PSYle7QQ')], ['RTVC Noticias', YT('UCykAfJIwT4VSQDFdRrZ1DXA')],
    ['BBC News Mundo', YT('UCUBIrDsIVzRpKsClMlSlTpQ')], ['CNN en Español', YT('UC_lEiu6917IJz03TnntWUaQ')], ['El Espectador', YT('UCFYdMS-M4mRdbxPuErz1CVw')]],
  deportes: [['Win Sports', YT('UCZjpA3YBPXvJv3pg4SPEjfw')]],
  tecnologia: [['Xataka TV', YT('UCUrYBZGlEOSD1_ds_HcNd6A')], ['Platzi', YT('UC55-mxUj5Nj3niXFReG44OQ')], ['Date un Vlog', YT('UCQX_MZRCaluNKxkywkLEgfA')]],
  ciencia: [['NASA', YT('UCLA_DiR1FfKNvjuUpBHmylQ')], ['QuantumFracture', YT('UCbdSYaPD-lr1kW27UJuk8Pw')], ['Ciencia de Sofá', YT('UCMbQbVilo-nezMvwf1BZfAA')],
    ['National Geographic Latinoamérica', YT('UCnmlG_YzRYzWzJbW2oDn_ow')], ['TED', YT('UCAuUUnT6oDeKwE6v1NGQxug')]],
  entretenimiento: [['Caracol Televisión', YT('UCcpE1fmG2qBZatj28bak2ng')], ['El Rincón de Giorgio', YT('UCDZsyOkn-WTiTwgAvZSQ_cg')], ['La Kalle', YT('UClAlbNsawVywJF99roh7qvA')]],
  cortos: [['Vimeo Staff Picks', 'https://vimeo.com/channels/staffpicks/videos/rss']],
};
const ent = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const strip = (s: string) => ent(ent(s || '')).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (x: string, t: string) => x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, 'i'))?.[1] ?? '';
const attr = (x: string, re: RegExp) => x.match(re)?.[1] ?? '';
type Item = { t: string; u: string; s: string; d: string; i?: string; x?: string; v?: string };
function parse(xml: string, src: string, video: boolean): Item[] {
  const out: Item[] = [];
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/g) || [];
  for (const b of blocks.slice(0, 40)) {
    const t = strip(tag(b, 'title')); let u = strip(tag(b, 'link')) || attr(b, /<link[^>]*href="([^"]+)"/i);
    if (!/^https:\/\//.test(u) && /^https:\/\//.test(strip(tag(b, 'guid')))) u = strip(tag(b, 'guid'));
    if (!t || !/^https?:\/\//.test(u)) continue;
    u = u.replace(/^http:/, 'https:');
    const d = strip(tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'dc:date') || tag(b, 'updated'));
    let i = attr(b, /<media:thumbnail[^>]*url="([^"]+)"/i) || attr(b, /<media:content[^>]*url="([^"]+\.(?:jpe?g|png|webp)[^"]*)"/i) || attr(b, /<media:content[^>]*medium="image"[^>]*url="([^"]+)"/i)
      || attr(b, /<media:content[^>]*url="([^"]+)"[^>]*medium="image"/i) || attr(b, /<enclosure[^>]*url="([^"]+)"[^>]*type="image/i) || attr(b, /<enclosure[^>]*type="image[^"]*"[^>]*url="([^"]+)"/i)
      || attr(ent(b), /<img[^>]*src="(https:[^"]+)"/i);
    i = ent(i).replace(/^http:/, 'https:');
    const x = strip(tag(b, 'media:description') || tag(b, 'description') || tag(b, 'summary') || tag(b, 'content:encoded')).slice(0, 260);
    const it: Item = { t: t.slice(0, 240), u, s: src, d: d ? new Date(d).toISOString() : '' };
    if (i && /^https:\/\//.test(i)) it.i = i; if (x && x !== t) it.x = x;
    if (video) { const v = strip(tag(b, 'yt:videoId')); if (v) { it.v = v; it.i = `https://i.ytimg.com/vi/${v}/mqdefault.jpg`; it.u = 'https://www.youtube.com/watch?v=' + v; } }
    if (it.d === 'Invalid Date') it.d = '';
    out.push(it);
  }
  return out;
}
const cache = new Map<string, { at: number; items: Item[] }>();
async function feed([src, url]: Src, video: boolean): Promise<Item[]> {
  const c = cache.get(url); if (c && Date.now() - c.at < 10 * 60e3) return c.items;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'application/rss+xml, application/xml, text/xml, */*' }, signal: AbortSignal.timeout(7000) });
    if (!r.ok) throw new Error('http ' + r.status);
    const items = parse(await r.text(), src, video); cache.set(url, { at: Date.now(), items }); return items;
  } catch { return c?.items || []; }
}
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
async function collect(srcs: Src[], video: boolean, limit = 80) {
  const all = (await Promise.all(srcs.map(s => feed(s, video)))).flat();
  const seen = new Set<string>(); const out: Item[] = [];
  for (const it of all.sort((a, b) => (b.d || '').localeCompare(a.d || ''))) { const k = norm(it.t).slice(0, 80); if (seen.has(k) || seen.has(it.u)) continue; seen.add(k); seen.add(it.u); out.push(it); }
  return out.slice(0, limit);
}
// Portada: mezcla de lo más reciente de cada sección, para que no la acapare un solo medio
async function portada() {
  const parts = await Promise.all(['colombia', 'mundo', 'economia', 'deportes', 'tecnologia', 'entretenimiento'].map(c => collect(NEWS[c], false, 12)));
  const out: Item[] = []; for (let i = 0; i < 12; i++) for (const p of parts) if (p[i] && !out.some(o => o.u === p[i].u)) out.push({ ...p[i] });
  return out;
}

// ===== TV (INV-6): señales oficiales en vivo de YouTube. El id del video en vivo se resuelve aquí (no en el teléfono) y se
// guarda 10 min. Solo se muestra si YouTube dice que está en vivo y que se puede embeber; si no, "Sin señal en este momento".
type Live = { id: string; title: string; group: string; notes: string; live: boolean; v?: string; t?: string; i?: string; how?: string; at: number };
const liveCache = new Map<string, Live>();
const YT_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const ytHead = { 'User-Agent': YT_UA, 'Accept-Language': 'es-CO,es;q=0.9', 'Cookie': 'CONSENT=YES+1' };
// Página de un video (o /live cuando YouTube la muestra): id, si está en vivo, canal dueño y título.
// Desde servidores YouTube a veces entrega la página sin los datos del reproductor; por eso se leen también los del panel.
function parseWatch(html: string) {
  const v = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/)?.[1] || html.match(/"videoDetails":\{"videoId":"([\w-]{11})"/)?.[1]
    || html.match(/"currentVideoEndpoint":\{[\s\S]{0,600}?"watchEndpoint":\{"videoId":"([\w-]{11})"/)?.[1] || '';
  const live = /"liveIndicatorText"/.test(html) || /"videoDetails":\{[^}]*"isLive":true/.test(html) || /"isLiveNow":true/.test(html);
  const owner = html.match(/"videoOwnerRenderer":\{[\s\S]{0,4000}?"browseId":"(UC[\w-]{22})"/)?.[1] || html.match(/"videoDetails":\{[\s\S]{0,3000}?"channelId":"(UC[\w-]{22})"/)?.[1] || '';
  const t = html.match(/"videoPrimaryInfoRenderer":\{"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/)?.[1] || html.match(/<meta name="title" content="([^"]*)"/)?.[1] || '';
  return { v, live, owner, t: ent(t.replace(/\\u0026/g, '&').replace(/\\"/g, '"')) };
}
// Ids candidatos en la página del canal: elementos con la insignia "EN VIVO"
function liveCandidates(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/"(?:contentId|videoId)":"([\w-]{11})"/g)) {
    if (out.includes(m[1])) continue;
    const seg = html.slice(m.index || 0, (m.index || 0) + 2500);
    if (/THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE|BADGE_STYLE_TYPE_LIVE_NOW|"style":"LIVE"|EN VIVO/.test(seg)) out.push(m[1]);
    if (out.length >= 6) break;
  }
  return out;
}
async function checkLive(v: string, channelId: string, html?: string) {
  let w = html ? parseWatch(html) : null;
  if (!w || w.v !== v) w = parseWatch(await (await fetch('https://www.youtube.com/watch?v=' + v, { headers: ytHead, signal: AbortSignal.timeout(7000) })).text());
  if (w.v !== v || !w.live || w.owner !== channelId) return null;
  const o = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + v)}`, { headers: ytHead, signal: AbortSignal.timeout(5000) });
  return o.ok ? { v, t: w.t } : null; // oEmbed responde 200 solo si el dueño permite embeber el video
}
async function resolveLive(ch: any): Promise<Live> {
  const c = liveCache.get(ch.id); if (c && Date.now() - c.at < 10 * 60e3) return c;
  const base: Live = { id: ch.id, title: ch.title, group: ch.group_name || '', notes: ch.notes || '', live: false, at: Date.now() };
  try {
    let cands: string[] = []; let liveHtml = '';
    const hint = /^[\w-]{11}$/.test(ch.last_live_id || '') ? ch.last_live_id : '';
    // /live del canal: cuando hay transmisión YouTube suele entregar ahí la página del video; se prueba por id y por @handle
    const pages = [`https://www.youtube.com/channel/${ch.channel_id}/live`, ...(ch.handle ? [`https://www.youtube.com/${ch.handle}/live`] : [])];
    const htmls = await Promise.all(pages.map(u => fetch(u, { headers: ytHead, signal: AbortSignal.timeout(8000) }).then(r => r.text()).catch(() => '')));
    for (const hh of htmls) { const w = parseWatch(hh); if (w.v && w.owner === ch.channel_id) { liveHtml = hh; cands.unshift(w.v); break; } }
    if (!cands.length) for (const hh of htmls) for (const x of liveCandidates(hh)) if (!cands.includes(x)) cands.push(x);
    if (!cands.length) try { cands = liveCandidates(await (await fetch(`https://www.youtube.com/channel/${ch.channel_id}/streams`, { headers: ytHead, signal: AbortSignal.timeout(8000) })).text()); } catch {}
    // También los últimos videos del feed RSS oficial del canal (las transmisiones en vivo aparecen ahí)
    if (!cands.length) try { const x = await (await fetch(YT(ch.channel_id), { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(6000) })).text();
      for (const m of [...x.matchAll(/<yt:videoId>([\w-]{11})<\/yt:videoId>/g)].slice(0, 6)) if (!cands.includes(m[1])) cands.push(m[1]); } catch {}
    if (hint && !cands.includes(hint)) cands.splice(1, 0, hint); // el último live conocido, también comprobado
    cands = cands.slice(0, 8);
    const res = await Promise.all(cands.map((v, n) => checkLive(v, ch.channel_id, n === 0 ? liveHtml : undefined).catch(() => null)));
    let found: { v: string; t: string; how?: string } | null = res.find(Boolean) || null;
    // Si YouTube no entrega la página completa al servidor, se acepta el último live conocido solo si oEmbed confirma que
    // sigue publicado, que es del mismo canal (author_url) y que se puede embeber. Se marca como "señal 24 h (último live)".
    if (!found && hint) try {
      const o = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + hint)}`, { headers: ytHead, signal: AbortSignal.timeout(5000) });
      const j = o.ok ? await o.json() : null; const au = String(j?.author_url || '').toLowerCase();
      if (j && ch.handle && (au.endsWith('/' + ch.handle.toLowerCase()) || au.includes(ch.channel_id.toLowerCase())) && /en vivo|live|24/i.test(j.title || '')) found = { v: hint, t: String(j.title || ''), how: 'oembed' };
    } catch {}
    if (found && !found.how && found.v !== ch.last_live_id) await sb.from('tv_channels').update({ last_live_id: found.v, last_live_at: new Date().toISOString() }).eq('id', ch.id);
    if (!found) console.error('tv sin live', ch.id, JSON.stringify({ cands }));
    const out = found ? { ...base, live: true, v: found.v, t: found.t, how: found.how || 'live', i: `https://i.ytimg.com/vi/${found.v}/hqdefault_live.jpg` } : base;
    liveCache.set(ch.id, out); return out;
  } catch (e) { console.error('tv error', ch.id, String((e as Error)?.message || e).slice(0, 200)); return c ? { ...c } : base; }
}
async function tv() {
  const { data } = await sb.from('tv_channels').select('*').eq('enabled', true).order('ord');
  return await Promise.all((data || []).map(resolveLive));
}
// ===== Cine (INV-6): Internet Archive. Lista verificada en public.cine_titles (se actualiza con SQL) + búsqueda en el archivo
// limitada a obras publicadas antes de 1930 marcadas como dominio público (la licencia de Archive la declara quien sube: por eso
// solo se acepta junto con la fecha). Nunca se baja la película al servidor: el teléfono la reproduce desde archive.org.
const IAU = (id: string, f: string) => `https://archive.org/download/${encodeURIComponent(id)}/${f.split('/').map(encodeURIComponent).join('/')}`;
const thumb = (id: string) => `https://archive.org/services/img/${encodeURIComponent(id)}`;
async function cineList() {
  const { data } = await sb.from('cine_titles').select('*').eq('enabled', true).order('ord');
  return (data || []).map((x: any) => ({ id: x.ia_id, t: x.title, y: x.year, g: x.genre, lic: x.license, licu: x.license_url, attr: x.attribution, basis: x.basis, src: IAU(x.ia_id, x.file), i: thumb(x.ia_id), mb: x.size_mb, rt: x.runtime, ok: true, page: 'https://archive.org/details/' + x.ia_id }));
}
const PD = /creativecommons\.org\/(licenses\/publicdomain|publicdomain\/(mark|zero))/i;
const searchCache = new Map<string, { at: number; items: any[] }>();
async function cineSearch(q: string) {
  const k = norm(q); const c = searchCache.get(k); if (c && Date.now() - c.at < 30 * 60e3) return c.items;
  const words = k.replace(/[^a-z0-9 ]/g, ' ').trim().split(/\s+/).filter(w => w.length > 1).slice(0, 5);
  const qq = `mediatype:movies AND (collection:silent_films OR collection:feature_films) AND year:[1890 TO 1929] AND licenseurl:(*publicdomain*)` + (words.length ? ' AND (' + words.map(w => `title:${w}*`).join(' AND ') + ')' : '');
  const u = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(qq)}&fl[]=identifier&fl[]=title&fl[]=year&fl[]=licenseurl&sort[]=downloads+desc&rows=30&output=json`;
  const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error('archive ' + r.status);
  const j = await r.json();
  const { data: bl } = await sb.from('cine_blocklist').select('ia_id'); const block = new Set((bl || []).map((x: any) => x.ia_id));
  const items = (j?.response?.docs || []).filter((d: any) => d.identifier && !block.has(d.identifier) && +d.year <= 1929 && PD.test(String(d.licenseurl || '')))
    .map((d: any) => ({ id: d.identifier, t: String(d.title || d.identifier).slice(0, 140), y: +d.year, lic: 'Dominio público (EE. UU., antes de 1930)', licu: 'https://creativecommons.org/publicdomain/mark/1.0/', attr: 'Internet Archive · ' + d.identifier, i: thumb(d.identifier), ok: false, page: 'https://archive.org/details/' + d.identifier }));
  searchCache.set(k, { at: Date.now(), items }); return items;
}
// Archivo reproducible de un resultado de búsqueda (vuelve a comprobar año y licencia en los metadatos del ítem)
async function cineItem(id: string) {
  if (!/^[\w.\-]{2,120}$/.test(id)) throw new Error('id');
  const { data: bl } = await sb.from('cine_blocklist').select('ia_id').eq('ia_id', id).maybeSingle(); if (bl) throw new Error('No disponible');
  const r = await fetch('https://archive.org/metadata/' + encodeURIComponent(id), { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(9000) });
  const m = await r.json(); const md = m?.metadata || {};
  const year = parseInt(String(Array.isArray(md.year) ? md.year[0] : md.year || md.date || '').slice(0, 4));
  if (!(year <= 1929) || !PD.test(String(md.licenseurl || ''))) throw new Error('Esta película no pasa la revisión de licencia de DUNA.');
  const mp4 = (m.files || []).filter((f: any) => /\.mp4$/i.test(f.name) && +f.size > 0).sort((a: any, b: any) => ((+a.size >= 40e6 && +a.size <= 700e6 ? 0 : 1) - (+b.size >= 40e6 && +b.size <= 700e6 ? 0 : 1)) || (Math.min(+b.height || 0, 720) - Math.min(+a.height || 0, 720)) || (+a.size - +b.size));
  if (!mp4.length) throw new Error('Esta película no tiene un archivo que se pueda ver en el teléfono.');
  return { src: IAU(id, mp4[0].name), mb: Math.round(+mp4[0].size / 1e6), rt: typeof md.runtime === 'string' ? md.runtime : '', y: year };
}

// ===== Cartelera (TMDB) =====
// Clave: secreto de Edge Functions (TMDB_READ_TOKEN / TMDB_API_KEY) o, si no está, Supabase Vault (public.server_secret, solo service_role)
let tmKey: { at: number; token?: string; apiKey?: string } | null = null;
async function tmKeys() {
  if (tmKey && Date.now() - tmKey.at < 10 * 60e3) return tmKey;
  let token = Deno.env.get('TMDB_READ_TOKEN') || undefined, apiKey = Deno.env.get('TMDB_API_KEY') || undefined;
  if (!token && !apiKey) {
    const [a, k] = await Promise.all([sb.rpc('server_secret', { p_name: 'tmdb_read_token' }), sb.rpc('server_secret', { p_name: 'tmdb_api_key' })]);
    token = (a.data as string) || undefined; apiKey = (k.data as string) || undefined;
  }
  return (tmKey = { at: Date.now(), token, apiKey });
}
const tmDeps = async (): Promise<TM.Deps> => ({ ...(await tmKeys()), fetch,
  cacheGet: async k => { const { data } = await sb.from('cartelera_cache').select('data,at').eq('key', k).maybeSingle(); return data ? { at: Date.parse(data.at), data: data.data } : null; },
  cacheSet: async (k, data) => { await sb.from('cartelera_cache').upsert({ key: k, data, at: new Date().toISOString() }); } });
const ytEmbeddable = async (key: string) => (await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + key)}`, { signal: AbortSignal.timeout(6000) })).ok;
const TM_ATTR = { tmdb: 'Este producto usa la API de TMDB pero no está respaldado ni certificado por TMDB.', jw: 'Datos de dónde ver: JustWatch.', ads: 'Puede incluir anuncios de la plataforma' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'método' }, 405);
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u, error: ue } = await sb.auth.getUser(token);
  if (ue || !u?.user?.id) return json({ error: 'Inicia sesión para ver Descubrir' }, 401);
  const b = await req.json().catch(() => ({}));
  const type = String(b?.type || ''), cat = String(b?.cat || '');
  if (type === 'sources') return json({ news: Object.fromEntries(Object.entries(NEWS).map(([k, v]) => [k, [...new Set(v.map(s => s[0]))]])), videos: Object.fromEntries(Object.entries(VIDEOS).map(([k, v]) => [k, v.map(s => s[0])])) });
  const { data: lim } = await sb.rpc('rl_take', { p_user: u.user.id, p_key: 'feed', p_min: 40, p_day: 1500 });
  if (lim && !lim.ok) return json({ error: lim.why === 'min' ? `Vas muy rápido. Intenta de nuevo en ${lim.retry || 60} s.` : 'Llegaste al límite de hoy. Vuelve mañana.' }, 429);
  if (type === 'tv') return json({ items: await tv(), ads: 'Puede incluir anuncios de la plataforma' });
  if (type === 'cine') return json({ items: await cineList() });
  if (type === 'cartelera' || type === 'cartelera-ficha') {
    const d = await tmDeps(); if (!TM.hasKey(d)) return json({ items: [], sinClave: true, attr: TM_ATTR });
    try { return json(type === 'cartelera' ? { ...(await TM.lista(d, b)), attr: TM_ATTR } : { ...(await TM.ficha(d, b, ytEmbeddable)), attr: TM_ATTR }); }
    catch (e) { console.error('cartelera', String((e as Error).message).slice(0, 120)); return json({ error: 'La cartelera no respondió. Intenta de nuevo en un momento.' }, 502); }
  }
  if (type === 'pelis') { // Películas completas gratis de canales oficiales de YouTube (se revisan y renuevan solas en segundo plano)
    try {
      const td = await tmDeps(); const pd: PL.PDeps = { fetch, head: ytHead, cacheGet: td.cacheGet!, cacheSet: td.cacheSet!, tmdb: TM.hasKey(td) ? td : null };
      let r = await PL.catalogo(pd);
      if (!r.total) { await PL.mantener(pd, { canales: 6, videos: 24 }); r = await PL.catalogo(pd); }
      else { const job = PL.mantener(pd, { canales: 2, videos: 60 }).catch(e => console.error('pelis', String(e).slice(0, 120))); (globalThis as any).EdgeRuntime?.waitUntil?.(job); }
      return json({ ...r, ads: 'Puede incluir anuncios de la plataforma', attr: TM_ATTR });
    } catch (e) { console.error('pelis', String((e as Error).message).slice(0, 120)); return json({ error: 'Las películas no respondieron. Intenta de nuevo en un momento.' }, 502); }
  }
  if (type === 'cine-buscar') { try { return json({ items: await cineSearch(String(b?.q || '').slice(0, 60)) }); } catch { return json({ error: 'Internet Archive no respondió. Intenta de nuevo.' }, 502); } }
  if (type === 'cine-item') { try { return json(await cineItem(String(b?.id || ''))); } catch (e) { return json({ error: (e as Error).message }, 422); } }
  if (type === 'news') {
    if (cat === 'portada') return json({ items: await portada() });
    if (!NEWS[cat]) return json({ error: 'Categoría no válida' }, 400);
    return json({ items: await collect(NEWS[cat], false) });
  }
  if (type === 'videos') {
    if (cat === 'tendencias') { const parts = await Promise.all(Object.values(VIDEOS).map(v => collect(v, true, 10))); const out: Item[] = []; for (let i = 0; i < 10; i++) for (const p of parts) if (p[i]) out.push(p[i]); return json({ items: out }); }
    if (!VIDEOS[cat]) return json({ error: 'Categoría no válida' }, 400);
    return json({ items: await collect(VIDEOS[cat], true) });
  }
  if (type === 'search') {
    const q = norm(String(b?.q || '').slice(0, 80)).trim(); if (q.length < 2) return json({ items: [] });
    const words = q.split(/\s+/).filter(w => w.length > 1);
    const pool = String(b?.what) === 'videos' ? await collect(Object.values(VIDEOS).flat(), true, 400) : await collect(Object.values(NEWS).flat(), false, 600);
    return json({ items: pool.filter(it => { const t = norm(it.t + ' ' + (it.x || '') + ' ' + it.s); return words.every(w => t.includes(w)); }).slice(0, 60) });
  }
  return json({ error: 'Solicitud no válida' }, 400);
});
