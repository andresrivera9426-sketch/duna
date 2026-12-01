// Envía al grupo de prueba "Prueba IA" (cuenta de prueba A) los enlaces de la APK 1.0.9 en Drive, para probar tocar el enlace en la app.
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../src/services/sb.js', import.meta.url), 'utf8');
const URL_ = src.match(/https:\/\/[a-z0-9]+\.supabase\.co/)[0], KEY = src.match(/sb_publishable_[A-Za-z0-9_-]+/)[0];
const sb = createClient(URL_, KEY, { auth: { persistSession: false } });
await sb.auth.signInWithPassword({ email: 'prueba_ia_a_mwehcbaf@usuarios.duna.app', password: 'Duna-Prueba-2026!' });
const uid = (await sb.auth.getUser()).data.user.id;
const ID = '1IaPkszRWNqF6QP1EvbmHii9eEDq7chCA';
for (const body of [`APK DUNA (Drive, vista): https://drive.google.com/file/d/${ID}/view?usp=sharing`, `APK DUNA (directo): https://drive.usercontent.google.com/download?id=${ID}&export=download&confirm=t`]) {
  const { error } = await sb.from('messages').insert({ chat_id: '037bfbfb-a345-411b-a9a2-5c417bfd0b9c', sender_id: uid, kind: 'text', body, client_id: crypto.randomUUID() });
  console.log(error ? error.message : 'enviado: ' + body);
}
