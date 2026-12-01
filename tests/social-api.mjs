// Modo "social" de vista-enlace: datos de publicaciones por oEmbed oficial / metaetiquetas.  node tests/social-api.mjs
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../src/services/sb.js', import.meta.url), 'utf8');
const sb = createClient(src.match(/https:\/\/[a-z0-9]+\.supabase\.co/)[0], src.match(/sb_publishable_[A-Za-z0-9_-]+/)[0], { auth: { persistSession: false } });
await sb.auth.signInWithPassword({ email: 'prueba_ia_a_mwehcbaf@usuarios.duna.app', password: 'Duna-Prueba-2026!' });
export const SAMPLES = {
  youtube: 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
  tiktok: 'https://www.tiktok.com/@scout2015/video/6718335390845095173',
  x: 'https://x.com/jack/status/20',
  instagram: 'https://www.instagram.com/p/DcpM33KtEqZ/',
  facebook: 'https://www.facebook.com/facebook/videos/10153231379946729/',
  kick: 'https://kick.com/xqc',
};
let fails = 0;
for (const [net, url] of Object.entries(SAMPLES)) {
  const t0 = Date.now(); const { data, error } = await sb.functions.invoke('vista-enlace', { body: { url, mode: 'social' } });
  const okk = !error && data && !data.error && (data.title || data.description);
  console.log((okk ? '✔ ' : '· ') + net.padEnd(10), (Date.now() - t0) + ' ms', JSON.stringify({ via: data?.via, title: data?.title?.slice(0, 60), author: data?.author, embedId: data?.embedId, img: !!data?.imageData, err: data?.error || error?.message }));
  if (['youtube', 'tiktok', 'x'].includes(net) && !(okk && data.via === 'oembed')) fails++;
}
console.log(fails ? fails + ' FALLO(S) (oEmbed sin token debe funcionar en YouTube, TikTok y X)' : 'TODO OK'); process.exit(fails ? 1 : 0);
