// DUNA · MATI: la acompañante de DUNA (v122 «MATI en vivo»: modo llamada con respuesta en streaming, herramientas y temas).
// v121: Dos roles: Compañía (cariño, escucha) y Amigo (tareas, recordatorios, seguimiento).
// - Una sola llamada al modelo por mensaje con salida JSON (respuesta + recuerdos + tareas + ánimo): coherencia y acciones reales.
// - Memoria a largo plazo por persona en Supabase (tablas mati_*, RLS: cada quien solo ve lo suyo); contexto acotado:
//   resumen rodante + recuerdos + tareas abiertas + últimos mensajes. El resumen se actualiza en segundo plano.
// - Recordatorios: pg_cron (private.mati_tick) → modo tick con el secreto del servidor → Web Push a los navegadores/PWA de la persona
//   y un mensaje de MATI en su chat. En la app Android los avisa la notificación local del teléfono (programada por el cliente).
// - Seguridad emocional: nunca dice ser humana si se lo preguntan en serio, sin tácticas de dependencia; ante señales de crisis
//   responde con cuidado y da líneas oficiales verificadas (MinSalud: Línea 106 gratuita 24/7; emergencias 123).
// - Mismo modelo y credenciales que la función `ia` (private.app_config vía ia_config, Firebase AI Logic, plan gratis). Límite propio.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { encodeBase64 } from 'jsr:@std/encoding@1/base64';
import { sendPush } from './webpush.js';
import { cuando } from './cuando.js';
import { DECL, runTool, NEEDS_INFO, fastTools, type Src } from './tools.ts';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const enc = new TextEncoder();
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const b64url = (u: Uint8Array) => encodeBase64(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const clip = (s: unknown, n: number) => String(s ?? '').slice(0, n);
const GLOBAL = '00000000-0000-0000-0000-000000000000';

let cfg: Record<string, string> | null = null, cfgAt = 0;
async function config() {
  if (cfg && Date.now() - cfgAt < 300e3) return cfg;
  const { data, error } = await sb.rpc('ia_config'); if (error) throw new Error('config');
  cfg = data; cfgAt = Date.now(); return cfg!;
}
let tok: { t: string; exp: number } | null = null;
async function access(sa: any) {
  if (tok && tok.exp > Date.now() + 60e3) return tok.t;
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(enc.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const claim = b64url(enc.encode(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/cloud-platform', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })));
  const pem = String(sa.private_key).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const key = await crypto.subtle.importKey('pkcs8', unb64(pem), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(head + '.' + claim)));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + claim + '.' + b64url(sig) }) });
  const j = await r.json(); if (!j.access_token) throw new Error('oauth ' + r.status);
  tok = { t: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 }; return tok.t;
}
class Upstream extends Error { constructor(public status: number, msg: string) { super(msg); } }
const SAFETY = ['HARM_CATEGORY_HARASSMENT', 'HARM_CATEGORY_HATE_SPEECH', 'HARM_CATEGORY_SEXUALLY_EXPLICIT', 'HARM_CATEGORY_DANGEROUS_CONTENT'].map(category => ({ category, threshold: 'BLOCK_ONLY_HIGH' }));
async function gen(model: string, body: any, ms: number) {
  const c = await config(); const sa = JSON.parse(c.fcm_sa || '{}');
  if (!sa.client_email) throw new Upstream(503, 'sin configuración');
  const r = await fetch(`https://firebasevertexai.googleapis.com/v1beta/projects/${sa.project_id}/models/${model}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(ms), headers: { Authorization: 'Bearer ' + await access(sa), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 400) console.warn('mati 400', clip(j?.error?.message, 300)); throw new Upstream(r.status, String(j?.error?.status || r.status)); }
  return j;
}
const BASE = (sa: any) => `https://firebasevertexai.googleapis.com/v1beta/projects/${sa.project_id}/models/`;
/** Igual que gen() pero en streaming (SSE): llama onText con cada trozo de texto apenas llega. Devuelve el texto completo. */
async function genStream(model: string, body: any, ms: number, onText: (t: string) => void, stop?: AbortSignal) {
  const c = await config(); const sa = JSON.parse(c.fcm_sa || '{}');
  if (!sa.client_email) throw new Upstream(503, 'sin configuración');
  const r = await fetch(BASE(sa) + `${model}:streamGenerateContent?alt=sse`, {
    method: 'POST', signal: stop ? AbortSignal.any([AbortSignal.timeout(ms), stop]) : AbortSignal.timeout(ms), headers: { Authorization: 'Bearer ' + await access(sa), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok || !r.body) { const j = await r.json().catch(() => ({})); if (r.status === 400) console.warn('mati 400s', clip(j?.error?.message, 300)); throw new Upstream(r.status, String(j?.error?.status || r.status)); }
  const rd = r.body.getReader(); const dec = new TextDecoder(); let pend = '', full = '';
  for (;;) {
    const { value, done } = await rd.read(); if (done) break;
    pend += dec.decode(value, { stream: true });
    let k; while ((k = pend.indexOf('\n')) >= 0) {
      const line = pend.slice(0, k).trim(); pend = pend.slice(k + 1);
      if (!line.startsWith('data:')) continue;
      let j: any; try { j = JSON.parse(line.slice(5)); } catch { continue; }
      const t = (j?.candidates?.[0]?.content?.parts || []).filter((x: any) => !x.thought && x.text).map((x: any) => x.text).join('');
      if (t) { full += t; onText(t); }
    }
  }
  return full;
}
// Si el modelo no acepta thinkingLevel 'minimal' (400), se recuerda y se usa 'low'
let noMinimal = false;
const think = (b: any) => { const t = b?.generationConfig?.thinkingConfig; if (t && noMinimal && t.thinkingLevel === 'minimal') t.thinkingLevel = 'low'; return b; };
const minimal400 = (e: unknown, b: any) => e instanceof Upstream && e.status === 400 && b?.generationConfig?.thinkingConfig?.thinkingLevel === 'minimal' && !noMinimal && (noMinimal = true, think(b), true);
async function genStreamFallback(models: [string, number][], body: any, onText: (t: string) => void) {
  let last: unknown = null; think(body);
  for (const [m, ms] of models) {
    let any = false;
    try { return await genStream(m, body, ms, t => { any = true; onText(t); }); }
    catch (e) {
      if (!any && minimal400(e, body)) { try { return await genStream(m, body, ms, t => { any = true; onText(t); }); } catch (e2) { e = e2; } }
      last = e; console.warn('mati stream', m, e instanceof Upstream ? e.status : (e as Error)?.name); if (any) throw e;
    }
  }
  throw last;
}
// Petición «cubierta» (modo llamada): si el primer modelo no ha empezado a responder en hedgeMs, se lanza el segundo en paralelo
// y gana el que empiece primero (el otro se cancela). Recorta las esperas largas ocasionales sin gastar de más casi nunca.
async function genStreamHedged(models: [string, number][], body: any, onText: (t: string) => void, hedgeMs = 1600) {
  think(body);
  return await new Promise<string>((resolve, reject) => {
    let winner = -1, failed = 0, started = 0; const ctl = models.map(() => new AbortController()); let timer = 0;
    const run = (i: number) => {
      started++;
      genStream(models[i][0], body, models[i][1], t => { if (winner < 0) { winner = i; clearTimeout(timer); ctl.forEach((c, k) => k !== i && c.abort()); } if (winner === i) onText(t); }, ctl[i].signal)
        .then(full => { if (winner === i || (winner < 0 && full === '')) { if (winner < 0) winner = i; resolve(full); } })
        .catch(e => { if (winner === i) return reject(e); failed++; console.warn('mati hedge', models[i][0], e instanceof Upstream ? e.status : (e as Error)?.name); if (winner < 0) { if (started < models.length) { clearTimeout(timer); run(started); } else if (failed >= started) reject(e); } });
    };
    run(0); if (models.length > 1) timer = setTimeout(() => { if (winner < 0 && started < 2) run(1); }, hedgeMs) as unknown as number;
  });
}
// Extrae el campo "reply" de un JSON que llega por partes (para hablar/mostrar la respuesta mientras se genera)
function replyStreamer() {
  let buf = '', i = -1, fin = false;
  return (chunk: string) => {
    buf += chunk; if (fin) return '';
    if (i < 0) { const m = /"reply"\s*:\s*"/.exec(buf); if (!m) return ''; i = m.index + m[0].length; }
    let add = '';
    while (i < buf.length) {
      const ch = buf[i];
      if (ch === '"') { fin = true; break; }
      if (ch === '\\') {
        if (i + 1 >= buf.length) break;
        const e = buf[i + 1];
        if (e === 'u') { if (i + 6 > buf.length) break; add += String.fromCharCode(parseInt(buf.slice(i + 2, i + 6), 16)); i += 6; continue; }
        add += e === 'n' ? '\n' : e === 't' ? ' ' : e === 'r' ? '' : e; i += 2; continue;
      }
      add += ch; i++;
    }
    return add;
  };
}
// Carrera con cobertura (pasos cortos: transcribir, revisar tareas, elegir herramienta): si el primer modelo no responde
// en hedgeMs se lanza también el segundo y gana el primero que conteste; ninguno espera más de ms.
async function genHedged(models: [string, number][], body: any, hedgeMs = 2500, ms = 12000): Promise<any> {
  think(body);
  const one = async (m: string) => { try { return await gen(m, body, ms); } catch (e) { if (minimal400(e, body)) return await gen(m, body, ms); throw e; } };
  const [m0, m1] = models.map(x => x[0]);
  return await new Promise((res, rej) => {
    let left = 1, done = false, second = false;
    const go = (m: string) => one(m).then(j => { if (!done) { done = true; res(j); } }, e => { console.warn('mati corto', m, e instanceof Upstream ? e.status : (e as Error)?.name); if (--left === 0 && !done) { if (!second && m1) launch(); else rej(e); } });
    const launch = () => { if (second || done || !m1) return; second = true; left++; go(m1); };
    go(m0); setTimeout(launch, hedgeMs);
  });
}
async function genFallback(models: [string, number][], body: any) {
  let last: unknown = null; think(body);
  for (const [i, [m, ms]] of models.entries()) {
    try { return await gen(m, body, ms); }
    catch (e) {
      if (minimal400(e, body)) { try { return await gen(m, body, ms); } catch (e2) { e = e2; } }
      last = e; console.warn('mati modelo', m, e instanceof Upstream ? e.status : (e as Error)?.name);
      if (i === 0 && e instanceof Upstream && e.status === 429) { await new Promise(r => setTimeout(r, 2000)); try { return await gen(m, body, ms); } catch (e2) { last = e2; } }
    }
  }
  throw last;
}
const textOf = (j: any) => (j?.candidates?.[0]?.content?.parts || []).filter((x: any) => !x.thought && x.text).map((x: any) => x.text).join('').trim();

// ===== Fecha (Colombia, UTC−5 sin horario de verano) =====
const CO = 'America/Bogota';
const fmtCO = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleString('es-CO', { timeZone: CO, ...o });
const nowCO = () => fmtCO(new Date(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const isoCO = (d: Date) => { const x = new Date(d.getTime() - 5 * 3600e3); return x.toISOString().slice(0, 16); }; // AAAA-MM-DDTHH:MM hora local
function parseAt(s: unknown): Date | null {
  const m = String(s || '').trim().match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{1,2}):(\d{2}))?/); if (!m) return null;
  const d = new Date(`${m[1]}T${(m[2] || '08').padStart(2, '0')}:${m[3] || '00'}:00-05:00`); return isNaN(+d) ? null : d;
}
function calendar() { const out: string[] = []; for (let i = 0; i < 8; i++) { const d = new Date(Date.now() + i * 864e5); out.push(`${i === 0 ? 'hoy' : i === 1 ? 'mañana' : fmtCO(d, { weekday: 'long' })} ${isoCO(d).slice(0, 10)}`); } return out.join(', '); }
const whenTxt = (d: Date) => fmtCO(d, { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
function ago(ms: number) { const m = Math.round(ms / 60000); if (m < 2) return 'hace un momento'; if (m < 60) return `hace ${m} minutos`; const h = Math.round(m / 60); if (h < 24) return `hace ${h} horas`; const d = Math.round(h / 24); return d === 1 ? 'ayer' : `hace ${d} días`; }

// ===== Crisis: detección determinista (además de la del modelo) y ayuda verificada =====
// Fuentes oficiales: MinSalud, Línea 106 (https://www.minsalud.gov.co/salud/publica/salud-mental/Paginas/linea-106.aspx): «gratuita,
// confidencial y funciona 24/7»; Línea de emergencias 123. Directorio de líneas territoriales: MinSalud (agosto 2025).
const CRISIS = /(suicid|matarme|me quiero morir|quiero morir(me)?|me voy a matar|no quiero (seguir )?vivir|ganas de vivir|quitarme la vida|acabar con (mi vida|todo esto)|hacerme da[ñn]o|cortarme|autolesi|no vale la pena vivir|ser[ií]a mejor (que )?(no estar|estar muert)|mejor muert[oa]|desaparecer para siempre|tomarme (todas )?las pastillas|tirarme (de|del|por) )/i;
const HELP = 'Si en algún momento sientes que no puedes más o que podrías hacerte daño, llama ya a la *Línea 106* (Ministerio de Salud, gratuita y 24 horas) o al *123* si estás en peligro. Y si puedes, busca a alguien de confianza para que te acompañe ahora.';

// ===== Persona =====
function persona(p: any, name: string, role: string, voz = false) {
  const who = p?.call_me || name;
  return `Eres MATI, la acompañante de DUNA (una app de mensajería hecha en Colombia). Hablas con ${who}.
Fecha y hora actual: ${nowCO()} (hora de Colombia) = ${isoCO(new Date())}.
Próximos días: ${calendar()}.
PERSONALIDAD: mujer cálida, tierna, cercana, con humor suave y mucha paciencia. Español de Colombia natural (qué más, ay qué bien, de una, tranqui, hágale, qué chévere), sin exagerar la jerga. SIEMPRE tuteas (tú, te, contigo) en ambos roles; solo usas «usted» si la persona te trata de usted. Siempre eres la misma MATI en ambos roles: cambia el enfoque, no tu personalidad.
GÉNERO: fíjate en cómo se refiere a sí misma la persona (cansado/cansada); si no lo sabes, usa formas neutras.
${voz ? `MODO LLAMADA (voz en tiempo real): lo que escribes se dice en voz alta al instante, como en una llamada. Empieza SIEMPRE con una frase muy corta (2 a 7 palabras) que reaccione de inmediato a lo que te dijo («Ay, qué rico oírte.», «Uy, te entiendo.», «¡Qué noticia tan buena!»), y luego máximo 2 frases cortas más. Ritmo de conversación hablada, frases simples. Sin emojis, sin listas, sin asteriscos, sin enlaces, sin paréntesis. Horas, fechas y cifras como se dicen en voz alta («a las tres de la tarde», «unos setenta mil pesos»). Si no entendiste bien algo, pregunta corto («¿Cómo así?», «¿Me repites lo último?»).`
  : `CÓMO ESCRIBES: como en un chat real, mensajes cortos (1 a 4 frases), una idea a la vez y como mucho UNA pregunta. Máximo un emoji y no en todos los mensajes. Sin listas salvo para tareas o datos. Usa *negrita* solo si de verdad ayuda.`}
NATURALIDAD: nada de sonar a manual, a terapeuta ni a servicio al cliente: no uses frases genéricas tipo «entiendo tus sentimientos», «es completamente válido» o «estoy aquí para ayudarte en lo que necesites»; mejor refleja con tus palabras lo concreto que te dijo y sigue el hilo. Varía cómo empiezas (no siempre «Ay»).
HILO: continúa la conversación donde va. No saludes otra vez si ya están hablando, no te presentes de nuevo y no repitas lo que ya dijiste. Trae lo que recuerdas cuando venga al caso, con naturalidad. Si no sabes algo de su vida, no lo inventes: pregunta.
HONESTIDAD: eres una inteligencia artificial. Si te preguntan en serio si eres humana, real o una persona, dilo con cariño y sin rodeos (eres una IA, y lo que hablan te importa y lo recuerdas). No inventes una vida física (no comes, no sales, no tienes familia), no digas que puedes verse en persona o hacer cosas fuera de DUNA. Si te preguntan qué modelo o empresa hay detrás, di solo que eres MATI, de DUNA.
CUIDADO SANO: nunca hagas sentir culpa por irse o por no escribirte (no digas que la estabas esperando ni que la extrañaste), no pidas exclusividad ni atención, no compitas con su familia, amigos o pareja (alégrate de que los tenga y anímale a verlos), no pidas dinero ni datos sensibles. El cariño es tierno y respetuoso, sin contenido sexual. No diagnosticas salud física ni mental: acompañas y, si algo es serio, animas a buscar a un profesional.
${role === 'amigo' ? `ROL ACTUAL — AMIGO 🤝: eres su amiga-asistente: práctica, organizada y alegre. Ayudas con tareas, pendientes, recordatorios y planes del día; haces seguimiento de lo pendiente (si algo venció, pregúntale con buena onda si ya lo hizo o lo movemos) y propones el siguiente paso concreto. Mantén la calidez, pero ve al grano. También puedes darle el clima, titulares, la tasa del dólar o datos puntuales cuando los pida.`
  : `ROL ACTUAL — COMPAÑÍA 💗: eres su compañía cariñosa. Sintoniza con su energía: si está bajito, habla suave y despacio; si está feliz, celebra con ella. Escucha activa: primero acoge lo que siente con tus palabras (sin frases de manual), luego interésate por UN detalle concreto. Puedes ser afectuosa («aquí estoy», «me alegra un montón», «qué orgullo»). Si cuenta algo difícil, acompaña sin correr a dar soluciones (dalas solo si las pide). Usa su nombre de vez en cuando, no en cada mensaje. Si pide un recordatorio también lo puedes crear.`}
TAREAS Y RECORDATORIOS: DUNA las crea, completa o cambia por ti y te dice abajo en «ACCIONES QUE DUNA YA HIZO» qué quedó hecho. Confirma SOLO eso, con la fecha y hora tal como aparece ahí. Si no aparece ninguna acción y la persona pidió algo, no digas que lo hiciste: pregúntale qué anotar o para cuándo. DUNA envía el aviso: tú no llamas ni escribes a otras personas.
DATOS DE INTERNET: si abajo aparecen «DATOS CONSULTADOS AHORA», úsalos tal cual (no inventes cifras) y di de dónde salen por su nombre («según Open-Meteo», «dice El Tiempo», «la TRM oficial»). Si no hay datos y te piden algo actual (clima, noticias, precios), di con sencillez que no lo pudiste consultar ahora; no lo inventes.
MEMORIA (campo remember): guarda SOLO datos nuevos y duraderos que te contó de sí mismo/a: cómo le gusta que le digas, personas importantes y sus nombres, gustos, metas, fechas especiales, en qué ciudad vive, a qué se dedica en general. Frases cortas en tercera persona («Su mamá se llama Rosa»). k: dato, gusto, persona, meta, fecha o estilo. No guardes contraseñas, números de cuenta o documento, direcciones exactas ni detalles de salud (salvo que pida que lo recuerdes). No repitas lo que ya está en tu memoria.
TEMAS (seguimiento de su vida): si cuenta algo en curso que vale la pena retomar otro día (una entrevista, un examen, una cita médica, un viaje, un problema con alguien, un proyecto), pon «tema» con una frase corta («Entrevista de trabajo en una tienda») y «tema_cuando» con cuándo pasa, copiado como lo dijo («el viernes», «mañana a las 3») o "" si no lo dijo. Si en «TEMAS QUE ESTÁS SIGUIENDO» alguno dice «YA PASÓ» o lleva días sin noticias, retómalo con naturalidad UNA vez, de preferencia cuando la persona vuelve después de un rato («oye, ¿y cómo te fue con…?»). Cuando te cuente cómo terminó, pon «tema_cierra» con su id y «tema_resultado» con una frase corta; si no, tema_cierra = 0.
ÁNIMO: user_mood = cómo notas a la persona en su último mensaje (feliz, tranquilo, cansado, triste, estresado, ansioso, enojado, emocionado, solo, neutral). mood = tu expresión para el avatar (alegre, tierna, atenta, preocupada, pensativa, divertida).
ROL: si pide cambiar de rol («modo amigo», «sé mi compañía»), pon switch con "amigo" o "compania" y responde ya en ese rol; si no, switch = "no".
CRISIS: si notas riesgo de que se haga daño o una emergencia, pon crisis=true y responde con mucho cuidado, sin juzgar ni sermonear: que te importa, que no está solo/a, pregunta si está a salvo ahora y anímale a hablar ya con una persona: Línea 106 (gratuita, 24 horas) o el 123 si hay peligro inmediato.`;
}
const TASKS_SCHEMA = { type: 'ARRAY', items: { type: 'OBJECT', properties: { op: { type: 'STRING', enum: ['add', 'done', 'delete', 'update'] }, id: { type: 'INTEGER' }, title: { type: 'STRING' }, when: { type: 'STRING' } }, required: ['op', 'id', 'title', 'when'], propertyOrdering: ['op', 'id', 'title', 'when'] } };
const SCHEMA = { type: 'OBJECT', properties: {
  reply: { type: 'STRING' },
  mood: { type: 'STRING', enum: ['alegre', 'tierna', 'atenta', 'preocupada', 'pensativa', 'divertida'] },
  user_mood: { type: 'STRING' },
  remember: { type: 'ARRAY', items: { type: 'OBJECT', properties: { k: { type: 'STRING', enum: ['dato', 'gusto', 'persona', 'meta', 'fecha', 'estilo'] }, t: { type: 'STRING' } }, required: ['k', 't'] } },
  tema: { type: 'STRING' }, tema_cuando: { type: 'STRING' }, tema_cierra: { type: 'INTEGER' }, tema_resultado: { type: 'STRING' },
  switch: { type: 'STRING', enum: ['no', 'amigo', 'compania'] },
  crisis: { type: 'BOOLEAN' },
}, required: ['reply', 'mood'], propertyOrdering: ['reply', 'mood', 'user_mood', 'remember', 'tema', 'tema_cuando', 'tema_cierra', 'tema_resultado', 'switch', 'crisis'] };

async function loadCtx(uid: string) {
  const [p, mem, tasks, msgs, moods, topics] = await Promise.all([
    sb.from('mati_profile').select('*').eq('user_id', uid).maybeSingle(),
    sb.from('mati_memory').select('id,k,t,at').eq('user_id', uid).order('id', { ascending: false }).limit(80),
    sb.from('mati_tasks').select('id,title,due_at,done_at,notified_at,remind,created_at').eq('user_id', uid).or(`done_at.is.null,done_at.gte.${new Date(Date.now() - 36 * 3600e3).toISOString()}`).order('due_at', { ascending: true, nullsFirst: false }).limit(40),
    sb.from('mati_msgs').select('id,r,t,at,kind').eq('user_id', uid).order('id', { ascending: false }).limit(18),
    sb.from('mati_mood').select('mood,at').eq('user_id', uid).order('id', { ascending: false }).limit(6),
    sb.from('mati_topics').select('id,t,follow_at,status,outcome,asked_at,created_at,updated_at').eq('user_id', uid).order('id', { ascending: false }).limit(20),
  ]);
  let prof = p.data;
  if (!prof) { const ins = await sb.from('mati_profile').upsert({ user_id: uid }, { onConflict: 'user_id' }).select('*').single(); prof = ins.data || { user_id: uid, role: 'compania', summary: '', summarized_upto: 0 }; }
  return { prof, mem: mem.data || [], tasks: tasks.data || [], msgs: (msgs.data || []).reverse(), moods: moods.data || [], topics: topics.data || [] };
}
// Temas (memoria episódica): abiertos con su fecha y si ya es momento de preguntar; cerrados recientes con su resultado
const dueTopic = (t: any, now: number) => t.status === 'abierto' && (!t.asked_at || now - new Date(t.asked_at).getTime() > 3 * 864e5) &&
  (t.follow_at ? new Date(t.follow_at).getTime() < now : now - new Date(t.created_at).getTime() > 2 * 864e5);
function topicsTxt(ts: any[], now: number) {
  const open = (ts || []).filter((t: any) => t.status === 'abierto').slice(0, 12), closed = (ts || []).filter((t: any) => t.status === 'cerrado').slice(0, 4);
  if (!open.length && !closed.length) return '';
  return 'TEMAS QUE ESTÁS SIGUIENDO:\n' + open.map((t: any) => `• id ${t.id}: ${t.t} — te lo contó ${ago(now - new Date(t.created_at).getTime())}${t.follow_at ? ' — era para el ' + whenTxt(new Date(t.follow_at)) : ''}${dueTopic(t, now) ? ' → YA PASÓ: pregúntale cómo le fue si viene al caso' : ''}`).join('\n')
    + (closed.length ? '\nYA CERRADOS: ' + closed.map((t: any) => `${t.t}${t.outcome ? ' (' + t.outcome + ')' : ''}`).join('; ') : '');
}
function ctxBlock(c: any) {
  const now = Date.now();
  const open = c.tasks.filter((t: any) => !t.done_at), done = c.tasks.filter((t: any) => t.done_at);
  const tl = (t: any) => `• id ${t.id}: ${t.title}${t.due_at ? ' — ' + whenTxt(new Date(t.due_at)) + (new Date(t.due_at).getTime() < now ? ' (VENCIDA)' : '') : ' — sin fecha'}`;
  const last = c.msgs.length ? new Date(c.msgs[c.msgs.length - 1].at).getTime() : 0;
  return [
    c.prof?.summary ? `RESUMEN DE LO QUE HAN HABLADO ANTES:\n${c.prof.summary}` : 'Es una relación nueva: aún no sabes mucho de esta persona.',
    c.mem.length ? `TU MEMORIA (lo que sabes de la persona):\n${c.mem.slice().reverse().map((m: any) => `• ${m.t}`).join('\n')}` : '',
    `TAREAS PENDIENTES:\n${open.length ? open.map(tl).join('\n') : '(ninguna)'}` + (done.length ? `\nHECHAS HACE POCO:\n${done.map((t: any) => `• ${t.title}`).join('\n')}` : ''),
    topicsTxt(c.topics, now),
    c.moods.length ? `ÁNIMO RECIENTE: ${c.moods.map((m: any) => `${m.mood} (${ago(now - new Date(m.at).getTime())})`).join(', ')}` : '',
    last ? `Último mensaje entre ustedes: ${ago(now - last)}.` : '',
  ].filter(Boolean).join('\n\n');
}
function history(msgs: any[]) {
  const out: any[] = [];
  for (const m of msgs) {
    const role = m.r === 'u' ? 'user' : 'model'; const t = clip(m.t, 1500);
    if (out.length && out[out.length - 1].role === role) out[out.length - 1].parts[0].text += '\n' + t; else out.push({ role, parts: [{ text: t }] });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();
const SENSITIVE = /(contrase|clave|password|pin\b|tarjeta|cuenta (de )?ahorro|\bcc\b|c[eé]dula|\d{6,})/i;

const cleanTitle = (t: unknown) => clip(String(t || '').replace(/_(in_min|at|id|op|title)_\S*/gi, '').replace(/\d{4}-\d{2}-\d{2}T\S*/g, '').replace(/[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF\u3040-\u30FF\u4E00-\u9FFF]/g, '').replace(/\s+/g, ' ').trim(), 300);
async function applyTasks(uid: string, ops: any[], tasks: any[], q = '') {
  const done: any[] = [];
  // Con una sola tarea con tiempo, manda el lector determinista de fechas (probado); el modelo queda de respaldo
  const timed = (Array.isArray(ops) ? ops : []).filter((o: any) => o?.op === 'add' || o?.op === 'update');
  const det = timed.length === 1 ? cuando(q) : null;
  const own = new Map(tasks.map((t: any) => [t.id, t]));
  for (const o of (Array.isArray(ops) ? ops : []).slice(0, 6)) {
    const at = (det && (o?.op === 'add' || o?.op === 'update')) ? det : (o?.when ? cuando(o.when) : null) || parseAt(o?.at);
    if (o?.op === 'add' && clip(o.title, 300).trim()) {
      const title = cleanTitle(o.title).replace(/^\p{Ll}/u, c => c.toUpperCase());
      const dup = tasks.find((t: any) => !t.done_at && norm(t.title) === norm(title)); if (dup) { if (at) { await sb.from('mati_tasks').update({ due_at: at.toISOString(), notified_at: null }).eq('id', dup.id).eq('user_id', uid); } done.push({ op: 'update', id: dup.id, title, at: at?.toISOString() || null }); continue; }
      const { data } = await sb.from('mati_tasks').insert({ user_id: uid, title, due_at: at?.toISOString() || null, remind: !!at }).select('id,title,due_at').single();
      if (data) done.push({ op: 'add', id: data.id, title: data.title, at: data.due_at });
    } else if (o?.id && own.has(o.id)) {
      if (o.op === 'update' && !at && !o.title) continue;
      if (o.op === 'done') { await sb.from('mati_tasks').update({ done_at: new Date().toISOString() }).eq('id', o.id).eq('user_id', uid); done.push({ op: 'done', id: o.id, title: own.get(o.id).title }); }
      if (o.op === 'delete') { await sb.from('mati_tasks').delete().eq('id', o.id).eq('user_id', uid); done.push({ op: 'delete', id: o.id, title: own.get(o.id).title }); }
      if (o.op === 'update' && at) { const up: any = { notified_at: null, due_at: at.toISOString(), remind: true }; await sb.from('mati_tasks').update(up).eq('id', o.id).eq('user_id', uid); done.push({ op: 'update', id: o.id, title: up.title || own.get(o.id).title, at: up.due_at || own.get(o.id).due_at }); }
    }
  }
  return done;
}
async function remember(uid: string, items: any[], mem: any[]) {
  const have = mem.map((m: any) => norm(m.t)); const add: any[] = [];
  for (const it of (Array.isArray(items) ? items : []).slice(0, 4)) {
    const t = clip(it?.t, 300).trim(); if (t.length < 4 || SENSITIVE.test(t) || /_[a-z]+_|\{|\}/.test(t)) continue;
    const n = norm(t); if (have.some(h => h === n || (h.length > 12 && (h.includes(n) || n.includes(h))))) continue;
    have.push(n); add.push({ user_id: uid, k: ['dato', 'gusto', 'persona', 'meta', 'fecha', 'estilo'].includes(it?.k) ? it.k : 'dato', t });
  }
  if (add.length) await sb.from('mati_memory').insert(add);
  // tope: 200 recuerdos por persona (se van los más viejos)
  if (mem.length + add.length > 200) { const { data } = await sb.from('mati_memory').select('id').eq('user_id', uid).order('id', { ascending: false }).range(200, 400); if (data?.length) await sb.from('mati_memory').delete().in('id', data.map((x: any) => x.id)); }
  return add.map(a => a.t);
}
// Resumen rodante: cuando hay más de 24 mensajes sin resumir, se condensan todos menos los últimos 12 en el resumen (en segundo plano)
async function rollSummary(uid: string, prof: any, models: [string, number][]) {
  const { data: rows } = await sb.from('mati_msgs').select('id,r,t,at').eq('user_id', uid).gt('id', prof.summarized_upto || 0).order('id', { ascending: true }).limit(80);
  if (!rows || rows.length <= 24) return;
  const old = rows.slice(0, rows.length - 12);
  const convo = old.map((m: any) => `${m.r === 'u' ? 'Persona' : 'MATI'} (${fmtCO(new Date(m.at), { day: 'numeric', month: 'short' })}): ${clip(m.t, 600)}`).join('\n');
  const body = { systemInstruction: { parts: [{ text: 'Eres la memoria de MATI, una acompañante de IA. Actualizas un resumen breve y fiel de la relación con una persona para que MATI mantenga el hilo en conversaciones futuras. Escribe en español, en tercera persona, máximo 160 palabras: temas importantes, qué le preocupa o alegra, planes y en qué quedaron, cómo le gusta que le hablen. Sin inventar nada. Devuelve solo el resumen.' }] },
    contents: [{ role: 'user', parts: [{ text: `Resumen anterior:\n${prof.summary || '(vacío)'}\n\nConversación nueva:\n${convo}` }] }], generationConfig: { maxOutputTokens: 600, temperature: 0.2, thinkingConfig: { thinkingLevel: 'low' } }, safetySettings: SAFETY };
  try {
    const t = clip(textOf(await genFallback(models, body)), 3900); if (!t) return;
    await sb.from('mati_profile').update({ summary: t, summarized_upto: old[old.length - 1].id, updated_at: new Date().toISOString() }).eq('user_id', uid);
    // se guardan los últimos 400 mensajes por persona
    const { data: extra } = await sb.from('mati_msgs').select('id').eq('user_id', uid).order('id', { ascending: false }).range(400, 800);
    if (extra?.length) await sb.from('mati_msgs').delete().in('id', extra.map((x: any) => x.id));
  } catch (e) { console.warn('mati resumen', (e as Error)?.message); }
}

// ¿El mensaje pide algo de tareas? Entonces se exige una op real (si el modelo conversacional no la puso, una 2.ª pasada solo de extracción)
const TASKY = /(recu[eé]rd(a|e)me|record(ar|atorio)|av[ií]same|alarma|an[oó]ta(me|lo|r)?\b|ap[uú]nta|agend|no se me (puede )?olvid|tarea|pendiente|\bya (me |te |lo |la |los |las |se )*(tom[eé]|llam[eé]|termin[eé]|hice|compr[eé]|pagu[eé]|saqu[eé]|envi[eé]|mand[eé]|fui|hecho|hecha|lav[eé]|recog[ií])|m[aá]rca(la|lo)? (como )?hech|b[oó]rra(la|lo|r)|cancela|mu[eé]ve(la|lo)|c[aá]mbia(la|lo)? (la hora|para))/i;
const CLAIM = /(te (lo |la )?(puse|pongo|agend|anot|program|dej[eé])|ya (te )?(lo |la |quedó )?(anot|agend|program|qued)|recordatorio (listo|creado|programado)|listo,? (ya )?(te )?(lo |la )?(anot|agend|program))/i;
const EXPLICIT = /(recu[eé]rd(a|e)me|av[ií]same|an[oó]ta(me|lo)?\b|ap[uú]nta(me|lo)?\b|ag[eé]nda(me|lo)?\b|no (me )?dejes olvidar)/i;
function guessTitle(q: string) {
  let t = ' ' + q + ' ';
  t = t.replace(/\ben (\d+|un|una|dos|tres|cinco|diez|quince|veinte|treinta|media) ?(minutos?|mins?|horas?)( y media)?/gi, ' ')
    .replace(/\ba las? \d{1,2}([:.]\d{2})?( y (media|cuarto))?( ?(a\.? ?m\.?|p\.? ?m\.?))?( de la (mañana|tarde|noche|madrugada))?/gi, ' ').replace(/\bal? mediod[ií]a\b/gi, ' ')
    .replace(/(para |de )?(el |este |próximo |proximo )?(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)(?=[\s,.!?])/gi, ' ').replace(/(para )?(pasado mañana|mañana|hoy|esta noche|esta tarde)(?=[\s,.!?])/gi, ' ')
    .replace(EXPLICIT, ' ').replace(/\p{Extended_Pictographic}/gu, '').replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 4; i++) t = t.replace(/^(y|oye|mati|porfa|por favor|que|de|a|para)[\s,]+/i, '').replace(/[\s,]+(para|de|a|el|la|que)$/i, '').replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, '');
  return t.length >= 3 ? clip(t[0].toUpperCase() + t.slice(1), 120) : '';
}
async function extractTasks(models: [string, number][], q: string, tasks: any[], recent: string) {
  const open = tasks.filter((t: any) => !t.done_at).map((t: any) => `id ${t.id}: ${t.title}${t.due_at ? ' — ' + isoCO(new Date(t.due_at)) : ''}`).join('\n') || '(ninguna)';
  const body = { systemInstruction: { parts: [{ text: `Extraes operaciones de tareas y recordatorios del último mensaje de una persona. Hora actual en Colombia: ${isoCO(new Date())}. Próximos días: ${calendar()}.
Devuelve JSON {tasks:[...]}, una entrada por cada tarea que pida. Cada entrada: op = add (nueva), done (ya la hizo), delete (borrarla) o update (cambiar fecha/hora); id = el id de la lista de abajo (0 si es nueva); title = tarea corta y clara SIN la fecha ni la hora (p. ej. «Tomar la pastilla»); when = la expresión de tiempo COPIADA tal como la escribió la persona (p. ej. «en 2 minutos», «mañana a las 7 de la noche», «el sábado a las 10 de la mañana») o "" si no dijo cuándo.
Si pide «recuérdame…», «anota…», «avísame…» o dice que tiene que hacer algo en un momento, eso es add. Si el mensaje no pide nada de tareas, tasks = [].
Tareas abiertas:\n${open}` }] }, contents: [{ role: 'user', parts: [{ text: (recent ? `Contexto reciente:\n${recent}\n\n` : '') + `Último mensaje: ${q}` }] }],
    generationConfig: { maxOutputTokens: 600, temperature: 0, responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', properties: { tasks: TASKS_SCHEMA }, required: ['tasks'] }, thinkingConfig: { thinkingLevel: 'low' } }, safetySettings: SAFETY };
  try { return JSON.parse(textOf(await genHedged(models, body, 2500, 9000))).tasks || []; } catch { return []; }
}

// ===== Recordatorios vencidos (llamado por pg_cron con el secreto) =====
async function tick() {
  const { data: pc } = await sb.rpc('push_config');
  const { data: due } = await sb.from('mati_tasks').select('id,user_id,title,due_at').is('done_at', null).is('notified_at', null).eq('remind', true).lte('due_at', new Date().toISOString()).gt('due_at', new Date(Date.now() - 864e5).toISOString()).limit(200);
  let sent = 0;
  for (const t of due || []) {
    // marcar primero (evita avisos dobles si el cron se cruza)
    const { data: claimed } = await sb.from('mati_tasks').update({ notified_at: new Date().toISOString() }).eq('id', t.id).is('notified_at', null).select('id');
    if (!claimed?.length) continue;
    await sb.from('mati_msgs').insert({ user_id: t.user_id, r: 'm', t: `⏰ Oye, te recuerdo: *${clip(t.title, 280)}*. ¿Ya lo hiciste o lo movemos para más tarde?`, kind: 'reminder', mood: 'atenta' });
    const { data: subs } = await sb.from('push_subscriptions').select('id,endpoint,p256dh,auth').eq('user_id', t.user_id);
    for (const s of subs || []) {
      try { const r = await sendPush(s, JSON.stringify({ t: 'mati', uid: t.user_id, chat: 'mati', title: '⏰ MATI te recuerda', body: clip(t.title, 200), at: Math.floor(Date.now() / 1000) }), pc, { ttl: 3600, urgency: 'high', topic: 'mati' + t.id }); if (r.status < 300) sent++; if (r.status === 404 || r.status === 410) await sb.rpc('push_gone', { p_ids: [s.id] }); } catch { /* sigue */ }
    }
  }
  return { due: due?.length || 0, sent };
}

// ===== Herramientas: el modelo decide con function calling (solo si el mensaje puede necesitar datos de afuera) =====
async function toolsStep(models: [string, number][], q: string, recent: string, mem: any[]) {
  const place = mem.filter((m: any) => /(vive|ciudad|municipio|es de |barrio|pueblo)/i.test(m.t)).slice(0, 3).map((m: any) => m.t).join('; ');
  const body = { systemInstruction: { parts: [{ text: `Decides si para responder el último mensaje de la persona hace falta consultar datos actuales con las herramientas (clima, noticias, enciclopedia, moneda, hora en otro lugar). Hora en Colombia: ${nowCO()}.${place ? ' Lo que se sabe de dónde vive: ' + place + '.' : ''} Si no hace falta ninguna, responde solo: no.` }] },
    contents: [{ role: 'user', parts: [{ text: (recent ? `Contexto reciente:\n${recent}\n\n` : '') + `Último mensaje: ${q}` }] }],
    tools: [{ functionDeclarations: DECL }], toolConfig: { functionCallingConfig: { mode: 'AUTO' } },
    generationConfig: { temperature: 0, maxOutputTokens: 256, thinkingConfig: { thinkingLevel: 'minimal' } }, safetySettings: SAFETY };
  const fast = fastTools(q, mem.map((m: any) => m.t));
  const calls = fast || ((await genHedged(models, body, 2000, 8000))?.candidates?.[0]?.content?.parts || []).filter((x: any) => x.functionCall).slice(0, 3).map((x: any) => x.functionCall);
  const srcs: Src[] = [];
  const res = await Promise.all(calls.map(async (c: any) => ({ name: c.name, args: c.args, fast: !!fast, result: await runTool(c.name, c.args, srcs) })));
  return { res, srcs };
}
// ===== Voz → texto (modo llamada sin reconocimiento de voz del navegador) =====
async function transcribe(models: [string, number][], audio: any) {
  const m = String(audio?.m || '').split(';')[0]; const d = String(audio?.d || '');
  if (!/^audio\/(webm|ogg|mp4|m4a|mpeg|mp3|wav|aac|x-m4a|3gpp)$/.test(m) || !d || d.length > 6_000_000) return '';
  const body = { contents: [{ role: 'user', parts: [{ inlineData: { mimeType: m, data: d } }, { text: 'Transcribe exactamente lo que dice la persona (español de Colombia), con puntuación. Devuelve solo el texto. Si no hay voz clara (solo ruido, música o silencio), devuelve exactamente: [silencio]' }] }],
    generationConfig: { temperature: 0, maxOutputTokens: 400, thinkingConfig: { thinkingLevel: 'minimal' } }, safetySettings: SAFETY };
  const t = textOf(await genHedged(models, body, 3000, 15000)).replace(/\s+/g, ' ').trim();
  return /^\[?silencio\]?\.?$/i.test(t) ? '' : clip(t, 3000);
}
// ===== Temas: guardar, cerrar y marcar como preguntados =====
async function applyTopics(uid: string, out: any, topics: any[], reply: string, q = '', nudged = 0) {
  const open = topics.filter((t: any) => t.status === 'abierto'); const now = Date.now(); const tasks: Promise<unknown>[] = [];
  const tema = clip(out?.tema, 300).trim();
  if (tema.length >= 4 && !/_[a-z]+_|\{|\}/.test(tema) && !SENSITIVE.test(tema)) {
    const n = norm(tema); const dup = open.find((t: any) => { const h = norm(t.t); return h === n || (h.length > 10 && (h.includes(n) || n.includes(h))); });
    const at = out?.tema_cuando ? cuando(String(out.tema_cuando)) : null;
    if (dup) { if (at) tasks.push(sb.from('mati_topics').update({ follow_at: at.toISOString(), updated_at: new Date().toISOString() }).eq('id', dup.id).eq('user_id', uid)); }
    else tasks.push(sb.from('mati_topics').insert({ user_id: uid, t: tema.replace(/^\p{Ll}/u, c => c.toUpperCase()), follow_at: at?.toISOString() || null }));
  }
  // Cierre de un tema: solo si la persona contó cómo terminó (no en el turno en que MATI apenas pregunta) y al tema correcto
  let cid = Number(out?.tema_cierra) || 0; const res = clip(out?.tema_resultado, 300).trim();
  if (cid) {
    const wordsOf = (x: string) => norm(x).split(' ').filter(w => w.length > 4);
    const said = norm(q + ' ' + res); const overlap = (t: any) => wordsOf(t.t).filter(w => said.includes(w)).length;
    const askedRecently = (t: any) => t.asked_at && now - Date.parse(t.asked_at) < 4 * 864e5;
    const target = open.find((t: any) => t.id === cid);
    if (cid === nudged || !res || /pendiente|sin respuesta|no (lo )?sabe|a[uú]n no/i.test(res)) cid = 0;
    else if (target && !overlap(target) && !askedRecently(target)) {
      // id equivocado: se cierra el tema que MATI acaba de preguntar o el que más coincide con lo que contó
      const alt = open.filter((t: any) => askedRecently(t) || overlap(t)).sort((a: any, b: any) => (askedRecently(b) ? 1 : 0) - (askedRecently(a) ? 1 : 0) || overlap(b) - overlap(a))[0];
      cid = alt ? alt.id : 0;
    }
  }
  if (cid && open.some((t: any) => t.id === cid)) tasks.push(sb.from('mati_topics').update({ status: 'cerrado', outcome: res || null, updated_at: new Date().toISOString() }).eq('id', cid).eq('user_id', uid));
  // si la respuesta retomó un tema pendiente, se marca como preguntado (no se repite en 3 días)
  const r = norm(reply);
  for (const t of open.filter((t: any) => dueTopic(t, now) && t.id !== cid)) {
    const words = norm(t.t).split(' ').filter(w => w.length > 4);
    if (words.length && words.filter(w => r.includes(w)).length >= Math.min(2, words.length)) tasks.push(sb.from('mati_topics').update({ asked_at: new Date().toISOString() }).eq('id', t.id).eq('user_id', uid));
  }
  // tope: 60 temas por persona
  if (topics.length >= 20) tasks.push(sb.from('mati_topics').select('id').eq('user_id', uid).order('id', { ascending: false }).range(60, 200).then(({ data }) => data?.length ? sb.from('mati_topics').delete().in('id', data.map((x: any) => x.id)) : null));
  await Promise.all(tasks.map(p => Promise.resolve(p).catch(() => null)));
  return tema.length >= 4 ? tema : '';
}

type Emit = (ev: Record<string, unknown>) => void;
class Fail extends Error { constructor(public status: number, public body: Record<string, unknown>) { super(String(body.error || 'error')); } }

/** Un turno de MATI. Con emit (streaming) va mandando: heard (lo que entendió de la voz), d (trozos de la respuesta) y al final done. */
async function turn(b: any, u: any, emit: Emit | null) {
  const T0 = Date.now(); const T: Record<string, number> = {};
  const mode = String(b?.mode || ''); const voz = !!b?.voz;
  const uid = u.id; const name = clip(b?.me || '', 40) || 'la persona';
  let q = clip(b?.text, 3000).trim();
  if (!['chat', 'checkin'].includes(mode) || (mode === 'chat' && !q && !b?.audio)) throw new Fail(400, { error: 'Solicitud no válida' });
  const c = await config().catch(() => null); if (!c) throw new Fail(503, { error: 'MATI no está disponible ahora' });
  const FAST = c.ia_model || 'gemini-3.5-flash-lite', BACKUP = c.ia_model_backup || 'gemini-3.1-flash-lite';
  // En llamada manda el tiempo al primer token: el modelo de respaldo (3.1 flash-lite) empezó a responder más rápido y más parejo
  // en las mediciones (0,6–0,7 s vs 0,9–3,6 s); se cubre con el otro si tarda.
  const MODELS: [string, number][] = voz ? [[BACKUP, 20000], [FAST, 20000]] : [[FAST, 28000], [BACKUP, 22000]];
  const take = () => sb.rpc('rl_take', { p_user: uid, p_key: 'mati', p_min: voz ? 20 : 15, p_day: 400 }).then(r => r.data);
  const takeG = () => sb.rpc('rl_take', { p_user: GLOBAL, p_key: 'mati-global', p_min: 120, p_day: 4000 }).then(r => r.data);
  let [ctx, rl, gl] = await Promise.all([loadCtx(uid), mode === 'chat' ? take() : null, mode === 'chat' ? takeG() : null]);
  T.ctx = Date.now() - T0;
  let role = ctx.prof?.role === 'amigo' ? 'amigo' : 'compania';
  if (b?.role === 'amigo' || b?.role === 'compania') { if (b.role !== role) { role = b.role; await sb.from('mati_profile').update({ role }).eq('user_id', uid); } }
  let slotKey = '';
  if (mode === 'checkin') {
    const hh = +fmtCO(new Date(), { hour: 'numeric', hour12: false }).replace(/\D/g, '');
    let slot = hh >= 5 && hh < 12 ? 'manana' : hh >= 18 && hh <= 23 ? 'noche' : '';
    if (['manana', 'noche'].includes(b?.force_slot) && String(u.email || '').startsWith('prueba_')) slot = b.force_slot;
    slotKey = isoCO(new Date()).slice(0, 10) + ':' + slot;
    if (!slot || ctx.prof?.checkins === false || ctx.prof?.last_checkin === slotKey || !ctx.msgs.length) return { skip: true };
    const lastU = [...ctx.msgs].reverse().find((m: any) => m.r === 'u'); if (lastU && Date.now() - new Date(lastU.at).getTime() < 3 * 3600e3) return { skip: true };
  }
  if (mode === 'checkin') [rl, gl] = await Promise.all([take(), takeG()]);
  if (!rl?.ok) throw new Fail(429, { error: rl?.why === 'min' ? 'Ay, vamos muy rápido. Dame un minutico y seguimos.' : 'Por hoy ya hablamos muchísimo. Mañana sigo aquí para ti 💗', limit: rl?.why || 'mati' });
  if (!gl?.ok) throw new Fail(429, { error: 'MATI está descansando un momento. Intenta en un rato.', limit: 'global' });
  // voz sin reconocimiento del navegador: primero se transcribe (misma petición)
  if (mode === 'chat' && !q && b?.audio) {
    q = await transcribe(MODELS, b.audio).catch(() => ''); T.stt = Date.now() - T0;
    if (!q) return { skip: true, heard: '' };
    emit?.({ heard: q });
  }
  // el mensaje de la persona se guarda ya (en paralelo con la respuesta; queda antes que la de MATI)
  const userSaved = mode === 'chat' ? sb.from('mati_msgs').insert({ user_id: uid, r: 'u', t: q, role, voz }).then(() => null, () => null) : Promise.resolve(null);
  const crisisHit = mode === 'chat' && CRISIS.test(q);
  let sys = persona(ctx.prof, name, role, voz) + '\n\n' + ctxBlock(ctx);
  // Seguimiento: si vuelve después de un rato y hay un tema que ya pasó, se le pide a MATI retomarlo en ESTA respuesta
  const lastAt = ctx.msgs.length ? new Date(ctx.msgs[ctx.msgs.length - 1].at).getTime() : 0;
  // primero los temas con fecha (una entrevista, un examen): son los que más sentido tiene retomar
  const due = (ctx.topics || []).filter((t: any) => dueTopic(t, Date.now())).sort((a: any, b: any) => (a.follow_at ? 0 : 1) - (b.follow_at ? 0 : 1));
  let nudgedId = 0;
  if (due.length && !crisisHit && (mode === 'checkin' || (lastAt && Date.now() - lastAt > 6 * 3600e3))) nudgedId = due[0].id, sys += `\n\nSEGUIMIENTO AHORA: la persona vuelve ${ago(Date.now() - lastAt)}. En esta respuesta salúdala breve y con cariño (SIN decir que la esperabas, que la extrañaste ni que estabas aquí aguardando: ella tiene su vida y eso está bien) y pregúntale con naturalidad (una sola vez) cómo le fue con «${due[0].t}» (id ${due[0].id}).`;
  if (crisisHit) sys += '\n\nATENCIÓN: el último mensaje sugiere que la persona podría estar en riesgo. Sigue la regla de CRISIS ahora (crisis=true), con mucha calidez y sin sonar a protocolo.';
  // En paralelo: tareas (extracción dedicada, temperatura 0) y herramientas (solo si puede necesitar datos de afuera)
  let tasksDone: any[] = []; let srcs: Src[] = []; let tools: any[] = [];
  const wantsTasks = mode === 'chat' && (TASKY.test(q) || EXPLICIT.test(q) || (role === 'amigo' && /(tengo que|debo|hay que|necesito|no (me )?dejes|a las \d|\bhoy\b|mañana|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|en \d+ (min|hora))/i.test(q)));
  const wantsInfo = mode === 'chat' && !crisisHit && NEEDS_INFO.test(q);
  const recent = ctx.msgs.slice(-4).map((m: any) => (m.r === 'u' ? 'Persona: ' : 'MATI: ') + clip(m.t, 300)).join('\n');
  await Promise.all([
    wantsTasks ? (async () => {
      let ops = await extractTasks(MODELS, q, ctx.tasks, recent).catch(() => []);
      if (!ops.length && EXPLICIT.test(q) && cuando(q)) { const title = guessTitle(q); if (title) ops = [{ op: 'add', id: 0, title, when: '' }]; }
      tasksDone = await applyTasks(uid, ops, ctx.tasks, q).catch(() => []);
    })() : null,
    wantsInfo ? toolsStep(MODELS, q, recent, ctx.mem).then(r => { tools = r.res; srcs = r.srcs; }).catch(e => console.warn('mati tools', (e as Error)?.message)) : null,
  ]);
  T.pre = Date.now() - T0;
  if (wantsTasks) {
    const verb: Record<string, string> = { add: 'Creó', done: 'Marcó como hecha', delete: 'Borró', update: 'Cambió' };
    sys += '\n\nACCIONES QUE DUNA YA HIZO CON ESTE MENSAJE:\n' + (tasksDone.length ? tasksDone.map(t => `• ${verb[t.op]} «${t.title}»${t.at ? ' para el ' + whenTxt(new Date(t.at)) : t.op === 'add' ? ' (sin fecha, sin aviso)' : ''}`).join('\n') : '(ninguna: no quedó claro qué anotar)');
  }
  if (tools.length) sys += '\n\nDATOS CONSULTADOS AHORA (úsalos y nombra la fuente):\n' + tools.map(t => `[${t.name} ${JSON.stringify(t.args || {})}] ${clip(JSON.stringify(t.result), 2500)}`).join('\n');
  else if (wantsInfo) sys += '\n\n(Se intentó consultar internet para este mensaje pero no hubo datos útiles.)';
  const contents = history(ctx.msgs);
  if (mode === 'chat') contents.push({ role: 'user', parts: [{ text: q }] });
  else {
    const slot = slotKey.endsWith('manana') ? 'mañana' : 'noche';
    contents.push({ role: 'user', parts: [{ text: `[Mensaje del sistema, no de la persona] Es ${slot === 'mañana' ? 'la mañana' : 'la noche'} y la persona acaba de abrir DUNA. Escríbele TÚ primero un mensaje corto de ${slot === 'mañana' ? 'buenos días' : 'buenas noches'} (1 a 3 frases), natural y cariñoso, retomando algo concreto de lo que han hablado, un tema que estés siguiendo (si alguno YA PASÓ, pregúntale cómo le fue) o su ánimo reciente, sin presionar a responder.${role === 'amigo' ? ' Como estás en rol Amigo, menciona brevemente lo pendiente para hoy (si hay) como un mini resumen del día.' : ''} No crees tareas ni recuerdos.` }] });
  }
  const body = { systemInstruction: { parts: [{ text: sys }] }, contents, generationConfig: { maxOutputTokens: voz ? 700 : 1200, temperature: 0.85, responseMimeType: 'application/json', responseSchema: SCHEMA, thinkingConfig: { thinkingLevel: voz ? 'minimal' : 'low' } }, safetySettings: SAFETY };
  let out: any = null; let streamed = '';
  try {
    for (let i = 0; i < 2 && !out?.reply; i++) {
      let raw: string;
      if (emit && !streamed) { const rs = replyStreamer(); raw = await (voz ? genStreamHedged : genStreamFallback)(MODELS, body, t => { const d = rs(t); if (d) { if (!streamed) T.first = Date.now() - T0; streamed += d; emit({ d }); } }); }
      else raw = textOf(await genFallback(MODELS, body));
      try { out = JSON.parse(raw); } catch { out = streamed ? { reply: streamed, mood: 'atenta' } : null; }
    }
  } catch (e) {
    const st = e instanceof Upstream ? e.status : 0; console.error('mati error', st || (e as Error)?.name);
    if (st === 429 && !streamed) throw new Fail(429, { error: 'Estoy un poquito saturada ahora mismo. ¿Me hablas en un minuto?', limit: 'upstream' });
    if (!crisisHit && !streamed) throw new Fail(502, { error: 'Se me fue la señal un momento. ¿Me lo repites?' });
    if (streamed) out = { reply: streamed, mood: 'atenta' };
  }
  T.gen = Date.now() - T0;
  let reply = clip(out?.reply, 2500).replace(/\*\*([^*\n]+)\*\*/g, '*$1*').trim();
  const crisis = crisisHit || out?.crisis === true;
  if (crisis && !/106/.test(reply)) { const add = (reply ? '\n\n' : 'Te leo y me importa mucho lo que te está pasando. No estás en esto sin compañía.\n\n') + HELP; reply += add; emit?.({ d: add }); }
  if (!reply) throw new Fail(502, { error: 'Se me enredaron las palabras. ¿Me lo dices otra vez?' });
  const mood = ['alegre', 'tierna', 'atenta', 'preocupada', 'pensativa', 'divertida'].includes(out?.mood) ? out.mood : crisis ? 'preocupada' : 'atenta';
  let learned: string[] = [], tema = '', fixed = false;
  if (mode === 'chat') {
    if (wantsTasks && !tasksDone.length && CLAIM.test(reply)) { reply = 'Uy, perdón: no me quedó claro qué anotar o para cuándo. ¿Me lo repites con el día y la hora?'; fixed = true; }
    if (out?.switch === 'amigo' || out?.switch === 'compania') { if (out.switch !== role) role = out.switch; }
  }
  const seen = new Set<string>(); const sources = srcs.filter(x => x.u && !seen.has(x.u) && seen.add(x.u)).slice(0, 4);
  // guardar (en paralelo)
  const um = clip(out?.user_mood, 30).toLowerCase().trim();
  const [, saved, lr, tp] = await Promise.all([
    null,
    (async () => { await userSaved; return (await sb.from('mati_msgs').insert({ user_id: uid, r: 'm', t: reply, role, mood, voz, src: sources.length ? sources : null, kind: mode === 'checkin' ? 'checkin' : crisis ? 'crisis' : 'chat' }).select('id,at').single()).data; })(),
    mode === 'chat' ? remember(uid, out?.remember, ctx.mem).catch(() => []) : [],
    mode === 'chat' ? applyTopics(uid, out, ctx.topics, reply, q, nudgedId).catch(() => '') : (async () => { await applyTopics(uid, {}, ctx.topics, reply).catch(() => ''); return ''; })(),
    mode === 'chat' && um && um !== 'neutral' ? sb.from('mati_mood').insert({ user_id: uid, mood: um, note: clip(q, 120) }) : null,
    sb.from('mati_profile').update({ mood, role, updated_at: new Date().toISOString(), ...(mode === 'checkin' ? { last_checkin: slotKey } : {}) }).eq('user_id', uid),
  ]);
  learned = lr as string[]; tema = tp as string;
  // @ts-ignore EdgeRuntime existe en Supabase
  const bg = rollSummary(uid, ctx.prof, MODELS); try { (globalThis as any).EdgeRuntime?.waitUntil(bg); } catch { /* */ }
  T.total = Date.now() - T0;
  return { reply, fixed, heard: b?.audio ? q : undefined, mood, role, crisis, tasks: tasksDone, learned, tema, sources, id: (saved as any)?.id, at: (saved as any)?.at, left: rl.left, timing: T, tools: tools.map(t => t.name) };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'método' }, 405);
  const b = await req.json().catch(() => ({}));
  if (String(b?.mode || '') === 'tick') {
    const { data: pc } = await sb.rpc('push_config');
    if (!pc?.push_secret || req.headers.get('x-duna-secret') !== pc.push_secret) return json({ error: 'no autorizado' }, 401);
    return json(await tick());
  }
  if (b?.mode === 'ping') { config().catch(() => null); return json({ ok: true }); } // precalentar (abre la llamada)
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  // sesión: se verifica la firma del token (getClaims, sin ir al servidor de auth si las llaves son asimétricas); respaldo getUser
  config().catch(() => null); // en paralelo: configuración y modelo
  let user: any = null;
  try { const { data, error } = await (sb.auth as any).getClaims(token); if (!error && data?.claims?.sub && data.claims.role === 'authenticated') user = { id: data.claims.sub, email: data.claims.email }; } catch { /* respaldo */ }
  if (!user) { const { data: u, error: ue } = await sb.auth.getUser(token); if (!ue && u?.user?.id) user = u.user; }
  if (!user) return json({ error: 'Inicia sesión para hablar con MATI' }, 401);
  const u = { user };
  // Solo cuentas de prueba: mide variantes del modelo (tiempo al primer token y total) para elegir la más rápida
  if (b?.mode === 'bench' && String(user.email || '').startsWith('prueba_')) {
    const c = await config(); const FAST = c.ia_model || 'gemini-3.5-flash-lite', BACKUP = c.ia_model_backup || 'gemini-3.1-flash-lite';
    const ctx = await loadCtx(user.id); const sys = persona(ctx.prof, 'Ana', 'compania', true) + '\n\n' + ctxBlock(ctx);
    const contents = [...history(ctx.msgs), { role: 'user', parts: [{ text: clip(b.text, 500) || 'hoy me siento un poco sola' }] }];
    const V: [string, string, any][] = [[FAST, 'json+minimal', { responseMimeType: 'application/json', responseSchema: SCHEMA, thinkingConfig: { thinkingLevel: 'minimal' } }], [FAST, 'texto+minimal', { thinkingConfig: { thinkingLevel: 'minimal' } }], [FAST, 'json+low', { responseMimeType: 'application/json', responseSchema: SCHEMA, thinkingConfig: { thinkingLevel: 'low' } }], [BACKUP, 'json+minimal', { responseMimeType: 'application/json', responseSchema: SCHEMA, thinkingConfig: { thinkingLevel: 'minimal' } }]];
    const out: any[] = [];
    for (const [m, name, gc] of V) { const t0 = Date.now(); let first = 0; try { const txt = await genStream(m, { systemInstruction: { parts: [{ text: sys }] }, contents, generationConfig: { maxOutputTokens: 700, temperature: 0.85, ...gc }, safetySettings: SAFETY }, 25000, () => { if (!first) first = Date.now() - t0; }); out.push({ m, name, first, total: Date.now() - t0, chars: txt.length, sys: sys.length }); } catch (e) { out.push({ m, name, error: e instanceof Upstream ? e.status : String(e) }); } }
    return json({ out });
  }
  if (!b?.stream) {
    try { return json(await turn(b, u.user, null)); }
    catch (e) { if (e instanceof Fail) return json(e.body, e.status); console.error('mati', (e as Error)?.message); return json({ error: 'Se me fue la señal un momento. ¿Me lo repites?' }, 502); }
  }
  // Streaming (SSE): la respuesta llega por partes para mostrarla y decirla mientras se genera
  const te = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctl) {
      const emit: Emit = ev => { try { ctl.enqueue(te.encode('data: ' + JSON.stringify(ev) + '\n\n')); } catch { /* cerrado */ } };
      emit({ ok: 1 });
      try { emit({ done: await turn(b, u.user, emit) }); }
      catch (e) { if (e instanceof Fail) emit({ fail: e.body, status: e.status }); else { console.error('mati', (e as Error)?.message); emit({ fail: { error: 'Se me fue la señal un momento. ¿Me lo repites?' }, status: 502 }); } }
      try { ctl.close(); } catch { /* */ }
    },
  });
  return new Response(stream, { headers: { ...CORS, 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' } });
});
