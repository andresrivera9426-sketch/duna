// Herramientas de MATI (gratis y sin llaves): clima (Open-Meteo), noticias (Google Noticias RSS: medios reales con su nombre),
// enciclopedia (Wikipedia; DuckDuckGo Instant Answer de respaldo), moneda (TRM oficial de datos.gov.co + open.er-api.com) y hora.
// El modelo las pide con function calling; cada resultado deja su fuente para citarla.
export type Src = { t: string; u: string };
const UA = 'DUNA-MATI/1.0 (+https://andresrivera9426-sketch.github.io/duna/)';
const clip = (s: unknown, n: number) => String(s ?? '').slice(0, n);
const strip = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/\s+/g, ' ').trim();
async function get(url: string, ms = 6000) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-CO,es;q=0.9' }, signal: AbortSignal.timeout(ms), redirect: 'follow' });
  if (!r.ok) throw new Error('http ' + r.status);
  return await r.text();
}
const WMO: Record<number, string> = { 0: 'despejado', 1: 'mayormente despejado', 2: 'parcialmente nublado', 3: 'nublado', 45: 'niebla', 48: 'niebla', 51: 'llovizna débil', 53: 'llovizna', 55: 'llovizna fuerte', 61: 'lluvia débil', 63: 'lluvia', 65: 'lluvia fuerte', 80: 'chubascos débiles', 81: 'chubascos', 82: 'chubascos fuertes', 95: 'tormenta', 96: 'tormenta con granizo', 99: 'tormenta fuerte con granizo' };
async function lugar(q: string, co = true) {
  const g = JSON.parse(await get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=es`));
  const rs = g?.results || []; return (co && rs.find((x: any) => x.country_code === 'CO')) || rs[0] || null;
}
export async function clima(q: string, srcs: Src[]) {
  const p = await lugar(q || 'Bogotá'); if (!p) return { error: 'No encontré ese lugar' };
  const f = JSON.parse(await get(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&current=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=3`));
  srcs.push({ t: 'Open-Meteo', u: `https://open-meteo.com/` });
  const c = f.current || {}, d = f.daily || {};
  return { lugar: [p.name, p.admin1, p.country].filter(Boolean).join(', '), ahora: { temperatura_c: c.temperature_2m, sensacion_c: c.apparent_temperature, estado: WMO[c.weather_code] ?? c.weather_code, lluvia_mm: c.precipitation, viento_kmh: c.wind_speed_10m },
    proximos_dias: (d.time || []).map((t: string, i: number) => ({ fecha: t, estado: WMO[d.weather_code[i]] ?? d.weather_code[i], max_c: d.temperature_2m_max[i], min_c: d.temperature_2m_min[i], prob_lluvia: d.precipitation_probability_max?.[i] })) };
}
function items(xml: string, n = 8) {
  return xml.split('<item>').slice(1, n + 1).map(it => {
    const g = (t: string) => strip((it.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1]?.replace(/<!\[CDATA\[|\]\]>/g, '') || '');
    const medio = g('source'); let titulo = g('title'); if (medio && titulo.endsWith(' - ' + medio)) titulo = titulo.slice(0, -(medio.length + 3));
    return { titulo, medio, fecha: g('pubDate'), url: g('link') };
  }).filter(x => x.titulo);
}
// Respaldo si Google Noticias limita: RSS directos de medios reales
const FEEDS: [string, string][] = [['El Tiempo', 'https://www.eltiempo.com/rss/colombia.xml'], ['BBC Mundo', 'https://feeds.bbci.co.uk/mundo/rss.xml']];
export async function noticias(q: string, srcs: Src[]) {
  const G = (x: string) => `https://news.google.com/rss/search?q=${encodeURIComponent(x)}&hl=es-419&gl=CO&ceid=CO:es-419`;
  const urls = q ? [G(q + ' when:3d'), G(q)] : ['https://news.google.com/rss?hl=es-419&gl=CO&ceid=CO:es-419'];
  let res: any[] = [], fuente = 'Google Noticias (Colombia)';
  for (const u of urls) { try { res = items(await get(u)); if (res.length) break; } catch { /* siguiente */ } }
  if (!res.length) {
    const words = q.toLowerCase().split(/\W+/).filter(w => w.length > 3);
    const all = (await Promise.all(FEEDS.map(async ([m, u]) => items(await get(u).catch(() => ''), 30).map(x => ({ ...x, medio: m }))))).flat();
    res = (words.length ? all.filter(x => words.some(w => x.titulo.toLowerCase().includes(w))) : all).slice(0, 6); fuente = 'El Tiempo y BBC Mundo (RSS)';
  }
  res = res.slice(0, 6);
  res.slice(0, 4).forEach(r => srcs.push({ t: (r.medio || 'Noticia') + ': ' + clip(r.titulo, 90), u: r.url }));
  return res.length ? { fuente, resultados: res.map(({ url: _u, ...r }) => r) } : { error: 'No encontré noticias recientes sobre eso' };
}
export async function enciclopedia(q: string, srcs: Src[]) {
  try {
    const s = JSON.parse(await get(`https://es.wikipedia.org/w/rest.php/v1/search/page?q=${encodeURIComponent(q)}&limit=2`));
    const p = s.pages?.[0];
    if (p) {
      const j = JSON.parse(await get(`https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(p.key)}`).catch(() => '{}'));
      const u = j?.content_urls?.desktop?.page || `https://es.wikipedia.org/wiki/${encodeURIComponent(p.key)}`;
      srcs.push({ t: 'Wikipedia: ' + p.title, u });
      return { titulo: p.title, resumen: clip(j.extract || strip(p.excerpt || ''), 1200), fuente: 'Wikipedia' };
    }
  } catch { /* respaldo */ }
  const d = JSON.parse(await get(`https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1&kl=es-es`).catch(() => '{}'));
  if (d?.AbstractText || d?.Answer) { srcs.push({ t: 'DuckDuckGo' + (d.AbstractSource ? ' · ' + d.AbstractSource : ''), u: d.AbstractURL || 'https://duckduckgo.com/?q=' + encodeURIComponent(q) }); return { resumen: clip(d.Answer || d.AbstractText, 1200), fuente: d.AbstractSource || 'DuckDuckGo' }; }
  return { error: 'No encontré información sobre eso' };
}
let trmCache: { dia: string; v: any } | null = null; // la TRM cambia una vez al día: se guarda mientras la función esté viva
export async function moneda(de: string, a: string, cantidad: number, srcs: Src[]) {
  de = clip(de || 'USD', 3).toUpperCase(); a = clip(a || 'COP', 3).toUpperCase(); const n = cantidad > 0 ? cantidad : 1;
  const out: any = { de, a, cantidad: n };
  const hoy = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
  const usdcop = [de, a].includes('COP') && [de, a].includes('USD');
  // en paralelo: TRM oficial (si es dólar–peso, con tiempo corto) y la tasa de mercado de respaldo
  const [trm, mk] = await Promise.all([
    usdcop ? (trmCache && trmCache.dia === hoy ? Promise.resolve(trmCache.v) : get('https://www.datos.gov.co/resource/32sa-8pi3.json?$order=vigenciadesde%20DESC&$limit=3', 3500).then(t => { const v = JSON.parse(t).find((x: any) => String(x.vigenciadesde).slice(0, 10) <= hoy); if (v) trmCache = { dia: hoy, v }; return v; }).catch(() => null)) : null,
    get(`https://open.er-api.com/v6/latest/${de}`, 4000).then(t => JSON.parse(t)).catch(() => null),
  ]);
  if (trm) { const v = +trm.valor; out.trm_oficial = { cop_por_usd: v, vigente_desde: trm.vigenciadesde?.slice(0, 10), resultado: de === 'USD' ? n * v : n / v }; srcs.push({ t: 'TRM oficial · Superfinanciera (datos.gov.co)', u: 'https://www.datos.gov.co/d/32sa-8pi3' }); return out; }
  if (mk?.rates?.[a]) { out.tasa = mk.rates[a]; out.resultado = n * mk.rates[a]; out.actualizado = mk.time_last_update_utc; srcs.push({ t: 'ExchangeRate-API', u: 'https://www.exchangerate-api.com' }); return out; }
  return { error: 'No pude obtener la tasa de cambio' };
}
export async function hora(q: string) {
  const p = q ? await lugar(q, false).catch(() => null) : null; const tz = p?.timezone || 'America/Bogota';
  return { lugar: p ? [p.name, p.country].filter(Boolean).join(', ') : 'Colombia', zona: tz, ahora: new Date().toLocaleString('es-CO', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }) };
}
const P = (props: Record<string, [string, string]>, req: string[]) => ({ type: 'OBJECT', properties: Object.fromEntries(Object.entries(props).map(([k, [t, d]]) => [k, { type: t, description: d }])), required: req });
export const DECL = [
  { name: 'clima', description: 'Clima actual y pronóstico de 3 días de una ciudad o municipio.', parameters: P({ lugar: ['STRING', 'Ciudad o municipio; si no lo dice, el que sepas de la persona o "Bogotá"'] }, ['lugar']) },
  { name: 'noticias', description: 'Titulares recientes de medios reales (Google Noticias Colombia). tema vacío = principales titulares del día.', parameters: P({ tema: ['STRING', 'Tema; vacío para titulares generales'] }, ['tema']) },
  { name: 'enciclopedia', description: 'Datos de Wikipedia sobre una persona, lugar, hecho o concepto que no sepas con seguridad.', parameters: P({ tema: ['STRING', 'Tema a buscar'] }, ['tema']) },
  { name: 'moneda', description: 'Convierte dinero o da la tasa de cambio (TRM oficial de Colombia para dólar–peso).', parameters: P({ de: ['STRING', 'Código ISO origen, p. ej. USD'], a: ['STRING', 'Código ISO destino, p. ej. COP'], cantidad: ['NUMBER', 'Cantidad (1 si no dice)'] }, ['de', 'a']) },
  { name: 'hora', description: 'Hora actual en otra ciudad o país.', parameters: P({ lugar: ['STRING', 'Ciudad o país'] }, ['lugar']) },
];
export async function runTool(name: string, a: any, srcs: Src[]) {
  try {
    if (name === 'clima') return await clima(clip(a?.lugar, 100), srcs);
    if (name === 'noticias') return await noticias(clip(a?.tema, 120), srcs);
    if (name === 'enciclopedia') return await enciclopedia(clip(a?.tema, 150), srcs);
    if (name === 'moneda') return await moneda(a?.de, a?.a, Number(a?.cantidad) || 1, srcs);
    if (name === 'hora') return await hora(clip(a?.lugar, 100));
    return { error: 'herramienta desconocida' };
  } catch (e) { return { error: 'No se pudo consultar ahora (' + clip((e as Error)?.message, 60) + ')' }; }
}
// ¿Puede necesitar datos de afuera? (solo entonces se gasta la consulta de herramientas: la charla emocional va directo)
export const NEEDS_INFO = /(clima|llov|lluvia|temperatura|calor|fr[ií]o|pron[oó]stico|noticia|titular|qu[eé] (pas[oó]|est[aá] pasando)|actualidad|d[oó]lar|euro|peso(s)? colombian|trm|tasa de cambio|cu[aá]nto (es|son|vale|est[aá]) .*(d[oó]lar|euro|peso)|qui[eé]n (es|fue|era|gan[oó])|qu[eé] (es|son|significa) (el|la|los|las|un|una)? ?[a-zá-ú]|cu[aá]ndo (fue|naci[oó]|muri[oó]|es el)|d[oó]nde (queda|est[aá]) |busca(me)?|investiga|cu[eé]ntame (sobre|de) (el|la|los|las)|qu[eé] hora es en|hora en )/i;

// Atajo sin modelo para pedidos claros (ahorra ~1 s): clima de un lugar dicho, dólar/euro a pesos, titulares generales
export function fastTools(q: string, mem: string[]): { name: string; args: any }[] | null {
  const t = q.normalize('NFC');
  if (/(clima|llov|lluvia|temperatura|pron[oó]stico|hace (fr[ií]o|calor))/i.test(t) && !/(noticia|d[oó]lar|euro)/i.test(t)) {
    const m = t.match(/\b(?:en|de|por|para)\s+((?:[A-ZÁÉÍÓÚÑ][\wáéíóúñ]+)(?:\s+(?:de\s+)?[A-ZÁÉÍÓÚÑ][\wáéíóúñ]+)*)/);
    const lugar = m?.[1] || mem.map(x => x.match(/(?:[Vv]ive en|es de)\s+([A-ZÁÉÍÓÚÑ][\wáéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][\wáéíóúñ]+)*)/)?.[1]).find(Boolean);
    return lugar ? [{ name: 'clima', args: { lugar } }] : null;
  }
  if (/(d[oó]lar|\btrm\b)/i.test(t) && !/(euro|bitcoin|libra|yen|real(es)?\b|sol(es)?\b|noticia)/i.test(t)) {
    const n = Number((t.match(/(\d[\d.,]*)\s*(?:d[oó]lares|usd)/i)?.[1] || '1').replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.')) || 1;
    return [{ name: 'moneda', args: { de: 'USD', a: 'COP', cantidad: n } }];
  }
  if (/(noticias|titulares)/i.test(t) && /(principales|de hoy|del d[ií]a|qu[eé] hay|cu[eé]ntame las|en colombia)\b/i.test(t) && !/(sobre|acerca|de la|del (?!d[ií]a))/i.test(t.replace(/del d[ií]a/i, ''))) return [{ name: 'noticias', args: { tema: '' } }];
  return null;
}
