// Sube una APK de prueba al almacenamiento privado del grupo de prueba y envía un enlace firmado (1 h) para probar la instalación real.
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../src/services/sb.js', import.meta.url), 'utf8');
const URL_ = src.match(/https:\/\/[a-z0-9]+\.supabase\.co/)[0], KEY = src.match(/sb_publishable_[A-Za-z0-9_-]+/)[0];
const sb = createClient(URL_, KEY, { auth: { persistSession: false } });
await sb.auth.signInWithPassword({ email: 'prueba_ia_a_mwehcbaf@usuarios.duna.app', password: 'Duna-Prueba-2026!' });
const uid = (await sb.auth.getUser()).data.user.id, G = '037bfbfb-a345-411b-a9a2-5c417bfd0b9c';
const path = `${G}/${uid}/DUNA-prueba-instalacion.apk`;
const { error } = await sb.storage.from('media').upload(path, fs.readFileSync(process.argv[2]), { contentType: 'application/vnd.android.package-archive', upsert: true });
if (error) throw error;
const { data } = await sb.storage.from('media').createSignedUrl(path, 3600, { download: 'DUNA-prueba-instalacion.apk' });
const { error: e2 } = await sb.from('messages').insert({ chat_id: G, sender_id: uid, kind: 'text', body: 'APK de prueba (instalación): ' + data.signedUrl, client_id: crypto.randomUUID() });
console.log(e2 ? e2.message : 'enviado', path);
