// Motor de conversación de DUNA (IA DUNA y, después, MATI). Ver README.md en esta carpeta.
// Da "hilación": cada pregunta viaja con una ventana acotada de turnos recientes, un resumen rodante de lo más antiguo y una
// memoria corta de la persona (en este teléfono). Turnos ordenados: una sola petición en curso por conversación, sin dobles envíos.
import { S } from '../../services/state.js';
import { kvGet, kvSet, kvDel } from '../../services/crypto.js';

export const VENTANA = 12;          // turnos completos que viajan tal cual (≈ 6 idas y vueltas)
export const MAX_CHARS = 9000;      // tope de caracteres de la ventana
export const APRENDER_CADA = 4;     // cada cuántos mensajes de la persona se actualiza la memoria
const uid = () => S.user?.id || 'anon';

/** Texto de un turno del historial local ({r:'me'|'ia', t, img, voice, heard, err}). */
export function textoTurno(x) {
  if (!x) return '';
  const t = (x.heard ? '🎤 ' + x.heard : '') || x.t || '';
  if (t) return t + (x.img && x.r === 'me' && x.t ? ' [con una foto]' : '');
  return x.img ? (x.r === 'me' ? '[Envié una foto]' : '[Generaste una imagen]') : x.voice ? '[Nota de voz]' : '';
}
/** Turnos limpios (sin errores ni vacíos) en formato {r, t}. */
export function turnosLimpios(hist) { return (hist || []).filter(x => x && !x.err && !x.pend).map(x => ({ r: x.r === 'ia' ? 'ia' : 'me', t: textoTurno(x) })).filter(x => x.t); }
/**
 * Divide el historial en: ventana (lo reciente, tal cual) y fuera (lo que ya no cabe, para el resumen).
 * La ventana empieza siempre en un mensaje de la persona y no pasa de VENTANA turnos ni de MAX_CHARS.
 */
export function ventana(hist, { n = VENTANA, max = MAX_CHARS } = {}) {
  const all = turnosLimpios(hist);
  let i = Math.max(0, all.length - n), chars = 0;
  for (let k = all.length - 1; k >= i; k--) { chars += all[k].t.length; if (chars > max) { i = k + 1; break; } }
  while (i < all.length && all[i].r !== 'me') i++;
  return { win: all.slice(i), fuera: all.slice(0, i) };
}

// ----- Estado por conversación (resumen rodante + memoria corta), en IndexedDB del teléfono -----
const kS = id => `conv:${id}:${uid()}`;
const kM = perfil => `conv-mem:${perfil}:${uid()}`;
export async function estado(id) { return (await kvGet(kS(id)).catch(() => null)) || { summary: '', upto: 0, mine: 0 }; }
export async function memoria(perfil = 'ia') { return (await kvGet(kM(perfil)).catch(() => null)) || []; }
export async function olvidar(id, perfil = 'ia') { await kvDel(kS(id)).catch(() => {}); await kvDel(kM(perfil)).catch(() => {}); }
export async function olvidarHilo(id) { await kvDel(kS(id)).catch(() => {}); }
export async function olvidarMemoria(perfil = 'ia') { await kvDel(kM(perfil)).catch(() => {}); }

/**
 * Prepara el cuerpo de una petición de chat con su contexto.
 * Devuelve { body, commit(respuesta) } — commit guarda el resumen/memoria nuevos que devuelva el servidor.
 */
export async function contexto(id, hist, { perfil = 'ia' } = {}) {
  const st = await estado(id), mem = await memoria(perfil);
  const { win, fuera } = ventana(hist);
  const body = { history: win, summary: st.summary || '', memory: mem };
  // lo que salió de la ventana desde el último resumen → se pliega al resumen (en paralelo en el servidor, sin cupo extra)
  const nuevos = fuera.slice(Math.min(st.upto || 0, fuera.length));
  if (nuevos.length >= 2) body.recap = nuevos.slice(-40);
  const mine = turnosLimpios(hist).filter(x => x.r === 'me').length;
  if (!body.recap && mine - (st.mine || 0) >= APRENDER_CADA) body.learn = win.slice(-8);
  return {
    body,
    async commit(r) {
      if (!r?.recap) return;
      const s2 = { summary: String(r.recap.summary || st.summary || '').slice(0, 2500), upto: body.recap ? fuera.length : (st.upto || 0), mine };
      await kvSet(kS(id), s2).catch(() => {});
      if (Array.isArray(r.recap.memory)) await kvSet(kM(perfil), r.recap.memory.filter(m => typeof m === 'string' && m.trim()).slice(0, 15)).catch(() => {});
    },
  };
}

// ----- Turnos: una petición en curso por conversación; doble envío del mismo texto = una sola respuesta -----
const enCurso = new Map(); // id → { firma, promesa }
const recientes = new Map(); // id → { firma, at }
const firma = p => JSON.stringify([p.text || '', !!p.audio, p.images?.length || 0]);
export const ocupada = id => enCurso.has(id);
/**
 * Envía un turno. fn(payload) hace la llamada real (p. ej. askIA('chat', …)).
 * - Si ya hay una petición en curso con el mismo contenido, devuelve esa misma promesa (no responde dos veces).
 * - Si hay otra distinta en curso, espera a que termine (turnos en orden).
 * - El mismo texto enviado otra vez en menos de 3 s después de responder se ignora (devuelve null).
 */
export async function turno(id, payload, fn) {
  const f = firma(payload), cur = enCurso.get(id);
  if (cur && cur.firma === f) return cur.promesa;
  const rec = recientes.get(id); if (rec && rec.firma === f && Date.now() - rec.at < 3000 && payload.text) return null;
  if (cur) await cur.promesa.catch(() => {});
  const promesa = (async () => { try { return await fn(payload); } finally { enCurso.delete(id); recientes.set(id, { firma: f, at: Date.now() }); } })();
  enCurso.set(id, { firma: f, promesa });
  return promesa;
}
