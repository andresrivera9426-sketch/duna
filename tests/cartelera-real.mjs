// Mide la cartelera real (servidor + TMDB): títulos por pestaña, sinopsis en español, tráiler insertable y "dónde verla" en CO.
// Además comprueba que la clave no sale del servidor. node tests/cartelera-real.mjs [salida.json]
import { createClient } from '@supabase/supabase-js'; import fs from 'node:fs';
const src = fs.readFileSync('src/services/sb.js', 'utf8');
const sb = createClient(src.match(/https:\/\/[a-z0-9]+\.supabase\.co/)[0], src.match(/sb_publishable_[A-Za-z0-9_-]+/)[0], { auth: { persistSession: false } });
await sb.auth.signInWithPassword({ email: 'prueba_ia_a_mwehcbaf@usuarios.duna.app', password: 'Duna-Prueba-2026!' });
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const call = async body => { const { data, error } = await sb.functions.invoke('descubrir', { body }); if (error) throw new Error((await error.context.json().catch(() => ({}))).error || error.message); return data; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const out = { at: new Date().toISOString(), listas: {}, fichas: {} };
const leak = await sb.rpc('server_secret', { p_name: 'tmdb_read_token' });
ok(!!leak.error && !leak.data, 'Un usuario no puede leer la clave (server_secret solo para el servidor): ' + (leak.error?.code || ''));
const LISTS = [['cines', {}], ['proximos', {}], ['plataformas', { medio: 'peli' }], ['plataformas', { medio: 'serie' }], ['tendencias', {}]];
for (const [l, extra] of LISTS) {
  const r = await call({ type: 'cartelera', lista: l, ...extra }); const k = l + (extra.medio ? '-' + extra.medio : '');
  const it = r.items || [];
  out.listas[k] = { n: it.length, conPoster: it.filter(x => x.p).length, conSinopsis: it.filter(x => x.s).length, conNota: it.filter(x => x.r != null).length, generos: [...new Set(it.flatMap(x => x.g))].length, ejemplo: it.slice(0, 5).map(x => `${x.t} (${x.f})`), sinClave: !!r.sinClave };
  console.log(k.padEnd(18), JSON.stringify(out.listas[k]));
  await sleep(1600);
}
// Filtros: un género y una plataforma
const ter = await call({ type: 'cartelera', lista: 'plataformas', medio: 'peli', genero: 27, proveedor: 8 }); await sleep(1600);
out.filtros = { 'plataformas Netflix + Terror': ter.items.length }; console.log('Netflix+Terror:', ter.items.length, ter.items.slice(0, 3).map(x => x.t).join(' | '));
// Fichas: hasta 12 de cines, 6 próximos, 8 de plataformas (pelis) y 4 series
const pick = async (l, extra, n) => (await call({ type: 'cartelera', lista: l, ...extra })).items.slice(0, n);
const sets = { cines: await pick('cines', {}, 12) }; await sleep(1500);
sets.proximos = await pick('proximos', {}, 6); await sleep(1500);
sets.plataformas = await pick('plataformas', { medio: 'peli' }, 8); await sleep(1500);
sets.series = await pick('plataformas', { medio: 'serie' }, 4);
for (const [k, l] of Object.entries(sets)) {
  const rows = [];
  for (const x of l) { await sleep(1600);
    try { const d = await call({ type: 'cartelera-ficha', id: x.id, m: x.m });
      rows.push({ t: d.t, sinopsisEs: !!d.s, trailer: d.trailers?.[0]?.lang || null, donde: (d.donde || []).map(p => p.n + '/' + p.tipo), conBoton: (d.donde || []).filter(p => p.url).length, sinBoton: (d.donde || []).filter(p => !p.url).map(p => p.n), jw: !!d.jw, cert: d.cert || null, fCO: d.fCO });
    } catch (e) { rows.push({ t: x.t, error: e.message }); } }
  const ok2 = rows.filter(r => !r.error);
  out.fichas[k] = { n: rows.length, errores: rows.filter(r => r.error).length, sinopsisEs: ok2.filter(r => r.sinopsisEs).length, trailer: ok2.filter(r => r.trailer).length, trailerEs: ok2.filter(r => r.trailer === 'Español').length,
    conDonde: ok2.filter(r => r.donde.length).length, proveedoresSinBoton: [...new Set(ok2.flatMap(r => r.sinBoton))], cert: ok2.filter(r => r.cert).length, rows };
  const f = out.fichas[k]; console.log(`fichas ${k}: ${f.n} · errores ${f.errores} · sinopsis es ${f.sinopsisEs} · tráiler ${f.trailer} (es ${f.trailerEs}) · dónde ver ${f.conDonde} · clasificación ${f.cert} · sin botón: ${f.proveedoresSinBoton.join(', ') || '—'}`);
}
fs.writeFileSync(process.argv[2] || '/workspace/duna-notes/cartelera/medicion.json', JSON.stringify(out, null, 1));
ok(Object.values(out.listas).every(x => x.n > 0 && !x.sinClave), 'Todas las pestañas traen títulos reales');
console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
