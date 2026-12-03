// Mide "Películas completas gratis" en el servidor real y revisa una muestra por cuenta propia desde esta conexión
// (página pública del video: canal, duración, países, edad, insertable). node tests/pelis-real.mjs [salida.json]
import { createClient } from '@supabase/supabase-js'; import fs from 'node:fs';
const OUT = process.argv[2] || '/workspace/duna-notes/pelis/medicion.json';
const src = fs.readFileSync('src/services/sb.js', 'utf8');
const sb = createClient(src.match(/https:\/\/[a-z0-9]+\.supabase\.co/)[0], src.match(/sb_publishable_[A-Za-z0-9_-]+/)[0], { auth: { persistSession: false } });
await sb.auth.signInWithPassword({ email: 'prueba_ia_a_mwehcbaf@usuarios.duna.app', password: 'Duna-Prueba-2026!' });
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const { data: r, error } = await sb.functions.invoke('descubrir', { body: { type: 'pelis' } });
if (error) { console.log('✘', error.message); process.exit(1); }
const it = r.items, n = it.length, pct = k => Math.round(100 * k / n);
const out = { at: new Date().toISOString(), total: n, pendientes: r.pendientes, canales: r.canales.map(c => ({ n: c.n, de: c.de, k: c.k })), generos: r.generos,
  espanol: it.filter(x => x.lang === 'es').length, ingles: it.filter(x => x.lang === 'en').length, tmdb: it.filter(x => x.tmdb).length, poster: it.filter(x => x.p).length,
  sinopsis: it.filter(x => x.s).length, nota: it.filter(x => x.r != null).length, ult30: it.filter(x => Date.now() - Date.parse(x.pub) < 30 * 864e5).length,
  ult7: it.filter(x => Date.now() - Date.parse(x.pub) < 7 * 864e5).length, minMin: Math.min(...it.map(x => x.min)), mediana: it.map(x => x.min).sort((a, b) => a - b)[n >> 1],
  ordenado: it.every((x, i) => !i || (it[i - 1].pub || '') >= (x.pub || '')), primeras: it.slice(0, 10).map(x => `${x.pub.slice(0, 10)} · ${x.cn} · ${x.t} (${x.min} min)`) };
console.log(JSON.stringify(out, null, 1));
ok(n >= 100, `Total: ${n} películas de ${out.canales.length} canales`);
ok(out.minMin > 60, `Todas duran más de 60 min (mínimo ${out.minMin} min, mediana ${out.mediana})`);
ok(out.generos.length >= 10, `Géneros con 3 o más películas: ${out.generos.length}`);
ok(out.ordenado, 'Más recientes primero');
console.log(`Español ${out.espanol} (${pct(out.espanol)}%) · TMDB ${out.tmdb} (${pct(out.tmdb)}%) · sinopsis ${out.sinopsis} (${pct(out.sinopsis)}%) · nota ${out.nota} (${pct(out.nota)}%) · últimos 30 días ${out.ult30}`);
// Muestra propia: 24 al azar (4 por canal si hay)
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const pick = []; for (const c of r.canales) pick.push(...it.filter(x => x.c === c.id).sort(() => Math.random() - .5).slice(0, 4));
const res = { revisadas: 0, sinDatos: 0, canal: 0, largo: 0, co: 0, edad: 0, insertable: 0, oembed: 0, malas: [] };
const pais = (await (await fetch('https://ipinfo.io/json')).json().catch(() => ({}))).country || '?';
for (const x of pick) {
  const html = await (await fetch('https://www.youtube.com/watch?v=' + x.v, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-CO,es;q=0.9', Cookie: 'CONSENT=YES+1' } })).text();
  const oe = (await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + x.v))).ok; if (oe) res.oembed++;
  const i = html.indexOf('ytInitialPlayerResponse'); if (i < 0) { res.sinDatos++; continue; } const s = html.slice(i, i + 900000);
  const ch = s.match(/"channelId":"(UC[\w-]{22})"/)?.[1], len = +(s.match(/"lengthSeconds":"(\d+)"/)?.[1] || 0), ac = s.match(/"availableCountries":\[([^\]]*)\]/)?.[1] || '', st = s.match(/"playabilityStatus":\{"status":"(\w+)"/)?.[1];
  if (!ch) { res.sinDatos++; continue; } res.revisadas++;
  const g = { canal: ch === x.c, largo: len > 3600, co: ac.includes('"CO"'), edad: st !== 'LOGIN_REQUIRED', insertable: /"playableInEmbed":true/.test(s.slice(0, 60000)) };
  for (const [k, v] of Object.entries(g)) if (v) res[k]++;
  if (!Object.values(g).every(Boolean)) res.malas.push(`${x.v} ${x.t}: ${Object.entries(g).filter(([, v]) => !v).map(([k]) => k).join(',')} (${st})`);
  await new Promise(z => setTimeout(z, 700));
}
out.muestra = { pais, ...res, total: pick.length }; console.log('Muestra propia desde', pais, JSON.stringify(out.muestra));
ok(res.revisadas >= 10 && res.malas.length === 0, `Muestra propia (${res.revisadas}/${pick.length} páginas leídas): canal oficial ${res.canal}, más de 60 min ${res.largo}, disponibles en Colombia ${res.co}, sin restricción de edad ${res.edad}, insertables ${res.insertable}; oEmbed ${res.oembed}/${pick.length}`);
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
