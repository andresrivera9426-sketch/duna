// Crea (una sola vez) el grupo de prueba "Prueba rendimiento" entre las cuentas de prueba A y B con ~600 mensajes (silenciado para B: no genera notificaciones).
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../src/services/sb.js', import.meta.url), 'utf8');
const URL_ = src.match(/SB_URL\s*=\s*'([^']+)'/)[1], KEY = src.match(/SB_KEY\s*=\s*'([^']+)'/)[1], DOM = src.match(/EMAIL_DOMAIN\s*=\s*'([^']+)'/)[1];
const PASS = 'Duna-Prueba-2026!', A = 'prueba_ia_a_mwehcbaf', B = 'prueba_ia_b_mwehcbaf', N = +(process.argv[2] || 600);
const cl = async u => { const c = createClient(URL_, KEY, { auth: { persistSession: false } }); const { data, error } = await c.auth.signInWithPassword({ email: u + DOM, password: PASS }); if (error) throw error; return [c, data.user.id]; };
const [ca, ida] = await cl(A), [cb, idb] = await cl(B);
let { data: g } = await ca.from('chats').select('id,title').eq('type', 'group').eq('title', 'Prueba rendimiento').limit(1);
let gid = g?.[0]?.id;
if (!gid) { const { data, error } = await ca.rpc('create_group', { p_title: 'Prueba rendimiento', p_description: 'Grupo de prueba de rendimiento (chats largos)', p_members: [idb], p_type: 'group', p_community: null }); if (error) throw error; gid = data; }
await cb.from('chat_prefs').upsert({ chat_id: gid, user_id: idb, muted_until: '2099-01-01T00:00:00Z' });
await ca.from('chat_prefs').upsert({ chat_id: gid, user_id: ida, muted_until: '2099-01-01T00:00:00Z' });
const { count } = await ca.from('messages').select('id', { count: 'exact', head: true }).eq('chat_id', gid);
const frases = ['Hola, ¿cómo vas?', 'Bien, todo en orden por acá', 'Mañana a las 3 nos vemos en la oficina', '¿Ya revisaste el documento?', 'Sí, le hice unos comentarios', 'Perfecto, gracias 🙌', 'Te paso el resumen en un rato', 'Listo, quedo atento', 'Recuerda la reunión del viernes a las 10', 'Jajaja sí, qué buena esa', 'Voy saliendo, llego en 20 minutos', '¿Almorzamos juntos hoy?'];
let made = 0; const t0 = Date.now() - N * 60e3;
for (let i = count || 0; i < N; i += 50) {
  for (const [c, uid] of [[ca, ida], [cb, idb]]) {
    const rows = []; for (let k = 0; k < 25 && i + made < N + 50; k++) { const n = i + rows.length; rows.push({ chat_id: gid, sender_id: uid, kind: 'text', body: `${frases[(n * 7 + (uid === ida ? 0 : 3)) % frases.length]} (#${n})`, client_id: crypto.randomUUID() }); }
    const { error } = await c.from('messages').insert(rows); if (error) throw error; made += rows.length;
  }
}
const { count: c2 } = await ca.from('messages').select('id', { count: 'exact', head: true }).eq('chat_id', gid);
console.log(JSON.stringify({ grupo: gid, mensajes: c2, creados: made }));
process.exit(0);
