// DUNA · envío de notificaciones push (disparado por la base de datos vía pg_net)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { sendPush } from './webpush.js';
import { sendNative, fcmCheck, fcmTest, fcmSelf } from './native.ts';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
let cfg: Record<string, string> | null = null;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', ...CORS } });
const lastSelf = new Map<string, number>();
// Diagnóstico desde Ajustes → Notificaciones: la persona (con su sesión) se envía un aviso de prueba por el mismo camino del servidor
async function selfTest(req: Request) {
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: u } = await sb.auth.getUser(jwt); const uid = u?.user?.id; if (!uid) return json({ error: 'sesión' }, 401);
  // Límite de 1 prueba cada 20 s por persona; se guarda en la base (cada petición puede caer en otra instancia de la función)
  if (Date.now() - (lastSelf.get(uid) || 0) < 20000) return json({ error: 'espera unos segundos' }, 429);
  const { data: last } = await sb.from('push_selftest').select('at').eq('user_id', uid).maybeSingle();
  if (last?.at && Date.now() - new Date(last.at).getTime() < 20000) return json({ error: 'espera unos segundos' }, 429);
  lastSelf.set(uid, Date.now());
  await sb.from('push_selftest').upsert({ user_id: uid, at: new Date().toISOString() });
  const p = { t: 'msg', ct: 'group', chat: 'duna-test', uid, title: 'DUNA', from: 'Diagnóstico', kind: 'text', body: '✅ Prueba del servidor: tus notificaciones llegan', at: Math.floor(Date.now() / 1000) };
  const { data: subs } = await sb.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', uid);
  const web = await Promise.all((subs || []).map(async (t: any) => { try { return (await sendPush(t, JSON.stringify({ ...p, t: 'test' }), cfg, { ttl: 600, urgency: 'high' })).status; } catch { return 0; } }));
  const native = await fcmSelf(sb, cfg!, uid, p).catch((e: Error) => [{ error: String(e?.message || e) }]);
  return json({ web, native });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'método' }, 405);
  if (!cfg) { const { data, error } = await sb.rpc('push_config'); if (error) return json({ error: error.message }, 500); cfg = data; }
  if (!req.headers.get('x-duna-secret') && new URL(req.url).searchParams.get('self') === '1') return selfTest(req);
  if (!cfg?.push_secret || req.headers.get('x-duna-secret') !== cfg.push_secret) return json({ error: 'no autorizado' }, 401);
  const { kind, id } = await req.json().catch(() => ({}));
  if (kind === 'fcmcheck') return json(await fcmCheck(cfg!));
  if (kind === 'fcmtest' && typeof id === 'string') return json(await fcmTest(sb, cfg!, id));
  if (!['msg', 'call'].includes(kind) || typeof id !== 'string') return json({ error: 'datos' }, 400);
  const nativeP = sendNative(sb, cfg!, kind, id).catch((e: Error) => ({ error: String(e?.message || e) }));
  const { data: targets, error } = await sb.rpc('push_targets', { p_kind: kind, p_id: id });
  if (error) return json({ error: error.message, native: await nativeP }, 500);
  const gone: number[] = []; const res: number[] = [];
  await Promise.all((targets || []).map(async (t: any) => {
    try {
      const r = await sendPush(t, JSON.stringify(t.payload), cfg, { ttl: kind === 'call' ? 45 : 86400, urgency: 'high', topic: kind === 'call' ? undefined : String(t.payload.chat).replace(/-/g, '').slice(0, 32) });
      res.push(r.status); if (r.status === 404 || r.status === 410) gone.push(t.sub_id);
    } catch (_e) { res.push(0); }
  }));
  if (gone.length) await sb.rpc('push_gone', { p_ids: gone });
  return json({ sent: res.length, status: res, gone: gone.length, native: await nativeP });
});
