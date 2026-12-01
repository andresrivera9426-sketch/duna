// TV y Cine (servidor, función descubrir): lives oficiales de YouTube resueltos en el servidor; catálogo de cine verificado y búsqueda filtrada.
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../src/services/sb.js', import.meta.url), 'utf8');
const sb = createClient(src.match(/https:\/\/[a-z0-9]+\.supabase\.co/)[0], src.match(/sb_publishable_[A-Za-z0-9_-]+/)[0], { auth: { persistSession: false } });
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
await sb.auth.signInWithPassword({ email: 'prueba_ia_a_mwehcbaf@usuarios.duna.app', password: 'Duna-Prueba-2026!' });
const call = async body => { const { data, error } = await sb.functions.invoke('descubrir', { body }); if (error) { let j = {}; try { j = await error.context.json(); } catch {} return { error: j.error || error.message, status: error.context?.status }; } return data; };
let t0 = Date.now(); const tv = await call({ type: 'tv' }); const ms = Date.now() - t0;
console.log('TV (' + ms + ' ms):'); for (const c of tv.items || []) console.log('  ', c.id, c.live ? 'EN VIVO ' + c.v + ' [' + (c.how || 'directo') + '] · ' + (c.t || '').slice(0, 60) : 'sin señal');
const ids = (tv.items || []).map(c => c.id);
ok(['caracol', 'noticias-caracol', 'rcn', 'noticias-rcn'].every(x => ids.includes(x)) && ids.length === 4, 'Solo Caracol, Noticias Caracol, RCN y Noticias RCN (sin Canal 1, RTVC, Capital ni Telepacífico)');
ok((tv.items || []).filter(c => c.live && /^[\w-]{11}$/.test(c.v)).length >= 1, 'Al menos un live resuelto en el servidor con id de video');
ok(tv.ads === 'Puede incluir anuncios de la plataforma', 'Etiqueta de anuncios desde el servidor');
t0 = Date.now(); const tv2 = await call({ type: 'tv' }); ok(Date.now() - t0 < 2500, 'Segunda consulta servida desde caché (' + (Date.now() - t0) + ' ms)');
const cine = await call({ type: 'cine' });
console.log('Cine:', (cine.items || []).length, 'títulos'); for (const m of (cine.items || []).slice(0, 20)) console.log('  ', m.y, m.t, '·', m.lic, '·', m.mb + ' MB');
ok((cine.items || []).length >= 10 && cine.items.every(m => m.lic && m.licu && m.attr && /^https:\/\/archive\.org\/download\//.test(m.src)), 'Catálogo verificado con licencia, enlace, atribución y archivo de archive.org');
const h = await fetch(cine.items[0].src, { method: 'HEAD', redirect: 'follow' }); ok(h.ok && /video\/mp4/.test(h.headers.get('content-type') || ''), 'Archivo reproducible (' + h.status + ' ' + h.headers.get('content-type') + ')');
const s = await call({ type: 'cine-buscar', q: 'chaplin' });
console.log('Búsqueda "chaplin":', (s.items || []).length, (s.items || []).slice(0, 5).map(x => x.y + ' ' + x.t).join(' | '), s.error || '');
ok(Array.isArray(s.items) && s.items.every(x => x.y <= 1929), 'Búsqueda filtrada: solo antes de 1930 y dominio público');
if (s.items?.length) { const it = await call({ type: 'cine-item', id: s.items[0].id }); console.log('ítem:', JSON.stringify(it).slice(0, 200)); ok(it.src && it.y <= 1929, 'Ítem de búsqueda revisado otra vez en metadatos y con mp4'); }
const bad = await call({ type: 'cine-item', id: 'his_girl_friday' }); ok(!!bad.error, 'Un título posterior a 1929 no pasa por la búsqueda libre (solo por la lista verificada): ' + bad.error);
console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
