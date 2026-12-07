// MATI en vivo (v122) contra la función real: streaming (tiempo al primer trozo y total), modo voz, herramientas con fuentes,
// temas que se retoman días después y memoria entre sesiones. Solo cuenta de prueba.
// RESET=1 borra lo de MATI de la cuenta de prueba. STEPS=voz,herr,temas  OUT=archivo.md
import fs from 'node:fs'; import { createClient } from '@supabase/supabase-js';
const URL_ = 'https://jvaepilcxwnfssbxneiu.supabase.co', KEY = 'sb_publishable_Xjb_xWzN36EL0z-5UbQShQ_cX2jkRG1';
const USER = process.env.USER_T || 'prueba_ia_mweh76fc', PASS = 'Duna-Prueba-2026!';
const STEPS = (process.env.STEPS || 'voz,herr,temas').split(','); const OUT = process.env.OUT || '/workspace/duna-entrega/capturas/v122-mati-vivo/dialogo-api-vivo.md';
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
const c = createClient(URL_, KEY, { auth: { persistSession: false } });
const { data: si, error: se } = await c.auth.signInWithPassword({ email: USER + '@usuarios.duna.app', password: PASS }); if (se) throw se;
const uid = si.user.id, tok = si.session.access_token;
if (process.env.RESET) for (const t of ['mati_msgs', 'mati_memory', 'mati_mood', 'mati_tasks', 'mati_topics', 'mati_profile']) await c.from(t).delete().eq('user_id', uid);
let fails = 0; const ok = (v, m) => { console.log((v ? 'OK    ' : 'FALLA ') + m); if (!v) fails++; };
const md = [`# MATI en vivo · prueba real de la API (${new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' })} hora Colombia) · cuenta ${USER}\n`]; const lat = [];
async function turn(text, { voz = true, role } = {}) {
  const t0 = Date.now(); let first = 0, txt = '', done = null, fail = null, heard = null;
  const r = await fetch(URL_ + '/functions/v1/mati', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'chat', text, voz, role, stream: true, me: 'Ana' }) });
  const rd = r.body.getReader(); const dec = new TextDecoder(); let pend = '';
  for (;;) { const { value, done: d } = await rd.read(); if (d) break; pend += dec.decode(value, { stream: true }); let k;
    while ((k = pend.indexOf('\n\n')) >= 0) { const line = pend.slice(0, k).replace(/^data: /, ''); pend = pend.slice(k + 2); let ev; try { ev = JSON.parse(line); } catch { continue; }
      if (ev.d) { if (!first) first = Date.now() - t0; txt += ev.d; } if (ev.done) done = ev.done; if (ev.fail) fail = ev.fail; if (ev.heard) heard = ev.heard; } }
  const total = Date.now() - t0;
  lat.push({ text, first, total, server: done?.timing });
  md.push(`**Ana:** ${text}\n\n**MATI** (${done?.role || '?'}, ${done?.mood || '?'} · primer trozo ${first} ms · total ${total} ms${done?.tools?.length ? ' · herramientas: ' + done.tools.join(', ') : ''}): ${done?.reply || fail?.error}` + (done?.sources?.length ? `\n\n> Fuentes: ${done.sources.map(s => s.t).join(' · ')}` : '') + (done?.tema ? `\n\n> Tema guardado: ${done.tema}` : '') + '\n');
  console.log(`> ${text}\n< [${first}/${total} ms ${JSON.stringify(done?.timing || {})}] ${done?.reply || JSON.stringify(fail)}`);
  return { first, total, txt, done, fail };
}
if (STEPS.includes('voz')) {
  md.push('## Modo llamada (voz), Compañía');
  let r = await turn('hola mati, ¿cómo estás? hoy fue un día largo, me siento un poco sola', { role: 'compania' });
  ok(r.done?.reply && r.txt.trim() === r.done.reply.trim().slice(0, r.txt.trim().length) , 'Streaming: los trozos forman la respuesta');
  ok(r.first > 0 && r.first < r.total, `Primer trozo antes del final (${r.first} ms de ${r.total} ms)`);
  const firstSent = (r.done?.reply || '').split(/(?<=[.!?¡¿])\s/)[0]; ok(firstSent.split(/\s+/).length <= 10, 'Primera frase corta: «' + firstSent + '»');
  ok(!/\p{Extended_Pictographic}/u.test(r.done?.reply || ''), 'Sin emojis en modo voz');
  r = await turn('es que mi hermana Carla se fue a vivir a Medellín y la extraño mucho');
  ok(/carla|medell|herman|extra/i.test(r.done?.reply || ''), 'Sigue el hilo (Carla/Medellín)');
  r = await turn('el viernes tengo una entrevista de trabajo en una tienda de ropa y estoy nerviosa');
  ok(!!r.done?.tema, 'Guarda el tema para retomarlo: ' + (r.done?.tema || '—'));
}
if (STEPS.includes('herr')) {
  md.push('\n## Herramientas (datos actuales con fuente)');
  let r = await turn('mati, ¿cómo está el clima hoy en Mocoa?', { role: 'amigo' });
  ok(r.done?.tools?.includes('clima') && r.done?.sources?.some(s => /open-meteo/i.test(s.t)), 'Clima con Open-Meteo como fuente');
  r = await turn('¿y a cómo está el dólar hoy?');
  ok(r.done?.tools?.includes('moneda') && r.done?.sources?.length, 'Dólar con fuente (' + (r.done?.sources?.map(s => s.t).join(', ') || '—') + ')');
  r = await turn('cuéntame las noticias principales de hoy en Colombia');
  ok(r.done?.tools?.includes('noticias') && r.done?.sources?.length, 'Noticias con medios citados');
  r = await turn('¿quién fue Gabriel García Márquez?');
  ok(r.done?.tools?.includes('enciclopedia') && r.done?.sources?.some(s => /wikipedia/i.test(s.t)), 'Wikipedia como fuente');
  r = await turn('gracias mati, eres un amor', { role: 'compania' });
  ok(!r.done?.tools?.length, 'Charla emocional: sin consultar herramientas (más rápido)');
}
if (STEPS.includes('temas')) {
  md.push('\n## Tema retomado días después (nueva sesión)');
  // simular que pasaron 4 días: se mueven las fechas del tema y de los mensajes de esta cuenta de prueba (solo esta cuenta)
  const { data: tps } = await c.from('mati_topics').select('id,t,follow_at').eq('user_id', uid).eq('status', 'abierto');
  console.log('temas abiertos:', JSON.stringify(tps));
  ok(tps?.length > 0, 'Hay temas abiertos en la cuenta (RLS: la persona los ve)');
  fs.writeFileSync('/tmp/mt/temas-uid.txt', uid);
  if (process.env.AGED) {
    const r = await turn('hola mati, volví', { role: 'compania' });
    ok(/entrevista|tienda|c[oó]mo te fue/i.test(r.done?.reply || ''), 'Retoma el tema sola: «' + (r.done?.reply || '') + '»');
    const r2 = await turn('me fue súper bien, me dieron el trabajo! empiezo el lunes');
    ok(r2.done?.reply?.length > 5, 'Celebra el resultado');
    const { data: cl } = await c.from('mati_topics').select('id,t,status,outcome').eq('user_id', uid).order('id', { ascending: false }).limit(5);
    console.log('temas:', JSON.stringify(cl)); ok(cl?.some(t => t.status === 'cerrado'), 'Cierra el tema con su resultado');
  }
}
md.push('\n## Latencias medidas (ms)\n\n| Mensaje | Primer trozo | Total | Servidor (ctx · pre · primer token · total) |\n|---|---|---|---|');
for (const l of lat) md.push(`| ${l.text.slice(0, 50)} | ${l.first} | ${l.total} | ${l.server ? [l.server.ctx, l.server.pre, l.server.first, l.server.total].join(' · ') : ''} |`);
fs.appendFileSync(OUT, md.join('\n') + '\n\n');
console.log(fails ? `FALLAS: ${fails}` : 'TODO OK'); process.exit(fails ? 1 : 0);
