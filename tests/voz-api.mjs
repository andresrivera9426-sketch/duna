// Voz de IA DUNA en el servidor: una sola voz, sin leer instrucciones (se transcribe el audio para comprobar lo que dice).
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../src/services/sb.js', import.meta.url), 'utf8');
const sb = createClient(src.match(/https:\/\/[a-z0-9]+\.supabase\.co/)[0], src.match(/sb_publishable_[A-Za-z0-9_-]+/)[0], { auth: { persistSession: false } });
await sb.auth.signInWithPassword({ email: 'prueba_ia_a_mwehcbaf@usuarios.duna.app', password: 'Duna-Prueba-2026!' });
const TEXT = '¡Hola! Soy IA DUNA. Cuéntame, ¿en qué te ayudo hoy?';
let fails = 0;
for (const voice of ['mujer', 'hombre']) {
  const t0 = Date.now(); const { data, error } = await sb.functions.invoke('ia', { body: { mode: 'tts', text: TEXT, voice } });
  if (error) { let m = error.message; try { m = JSON.stringify(await error.context.json()); } catch {} console.log('✘', voice, m); fails++; continue; }
  const bytes = Buffer.from(data.audio.d, 'base64'); const dur = data.audio.m === 'audio/wav' ? (bytes.length - 44) / (bytes.readUInt32LE(28)) : null;
  fs.writeFileSync(`/workspace/duna-entrega/capturas/v111/voz-${voice}.wav`, bytes);
  const tr = await sb.functions.invoke('ia', { body: { mode: 'transcribe', audio: { m: data.audio.m, d: data.audio.d } } });
  const said = tr.data?.text || tr.error?.message;
  const clean = !/instrucci|tono|colombia|cálido|empático|di con/i.test(said || '');
  console.log((clean && dur < 8 ? '✔ ' : '✘ ') + voice.padEnd(7), (Date.now() - t0) + ' ms', 'duración ' + dur?.toFixed(1) + ' s', '· dice: ' + JSON.stringify(said));
  if (!clean || !(dur < 8)) fails++;
}
console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
