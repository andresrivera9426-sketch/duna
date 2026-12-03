// Autocorrección automática con IA DUNA (sin preguntar ni mostrar sugerencias): al enviar, el texto se corrige (ortografía, tildes,
// puntuación y erratas obvias) conservando el significado, la jerga colombiana, emojis, @menciones, enlaces, nombres y código.
//  · Rápida: la IA tiene ~3 s; si falla, tarda o devuelve algo dudoso, se envía el texto original (nunca se bloquea un mensaje).
//  · Ligera: omite textos muy cortos o sin letras, guarda resultados (caché), límite local por minuto y solo contacta al servidor de DUNA.
//  · Privada: el texto solo va al servidor de DUNA. En chats cifrados de extremo a extremo la IA solo se usa si la persona ya aceptó el uso de IA DUNA
//    (mismo aviso que @IA: el texto sale del cifrado solo para esa consulta); si no, solo se aplica la corrección local sin conexión.
//  · Reversible: el mensaje queda con la marca «corregido» y quien lo escribió puede ver el original (guardado solo en su teléfono).
import { S, savePrefs } from '../services/state.js';
import { sb } from '../services/sb.js';

export const autofixOn = () => S.prefs.ia?.autofix !== false; // por defecto activada
export const setAutofix = v => { S.prefs.ia = { ...(S.prefs.ia || {}), autofix: !!v }; savePrefs(); };
const aiOk = e2e => !e2e || !!S.prefs.iaOk2;
export const AUTOFIX_MS = 4500;

// Palabras sin ambigüedad que casi siempre llevan tilde (corrección local, sirve también sin conexión o si la IA no responde)
const LOCAL = Object.fromEntries(('tambien:también ademas:además aqui:aquí alli:allí alla:allá asi:así despues:después ultimo:último ultima:última unico:único unica:única numero:número telefono:teléfono ' +
  'facil:fácil dificil:difícil rapido:rápido musica:música medico:médico cafe:café mama:mamá adios:adiós razon:razón corazon:corazón cancion:canción informacion:información direccion:dirección ' +
  'atencion:atención relacion:relación situacion:situación solucion:solución dia:día dias:días habia:había podria:podría tenia:tenía queria:quería ojala:ojalá ayudame:ayúdame avisame:avísame ' +
  'llamame:llámame escribeme:escríbeme hablame:háblame cuentame:cuéntame mandame:mándame pais:país quizas:quizás bogota:Bogotá medellin:Medellín colombia:Colombia ahi:ahí telefono:teléfono ' +
  'lastima:lástima exito:éxito practica:práctica pagina:página camara:cámara').split(' ').map(p => p.split(':')));
export function localFix(text) {
  return text.replace(/(^|[^\p{L}\p{N}_@#/.:-])([\p{L}]+)(?![\p{L}\p{N}_@/:-])/gu, (all, pre, w) => {
    const r = LOCAL[w.toLowerCase()]; if (!r) return all;
    const out = w === w.toUpperCase() && w.length > 1 ? r.toUpperCase() : w[0] === w[0].toUpperCase() ? r[0].toUpperCase() + r.slice(1) : r;
    return pre + out;
  });
}
// Elementos que la corrección nunca puede cambiar: enlaces, @menciones, #etiquetas, números, emojis y código
const KEEP = /https?:\/\/[^\s<]+|www\.[^\s<]+|@[\p{L}\p{N}_.]+|#[\p{L}\p{N}_]+|\d[\d.,:/-]*\d|\d|\p{Extended_Pictographic}\uFE0F?|`[^`]*`/gu;
const lev = (a, b) => { // distancia de edición por caracteres (con tope)
  if (a === b) return 0; const n = a.length, m = b.length; if (Math.abs(n - m) > Math.max(20, n)) return Math.max(n, m);
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) { const cur = [i]; for (let j = 1; j <= m; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[m];
};
// Palabras (sin tildes ni mayúsculas, de 3+ letras) del original que siguen presentes: evita que la IA responda o reescriba en vez de corregir
const toks = t => (t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z0-9ñ]{3,}/g) || []);
const overlap = (a, b) => { const A = toks(a); if (A.length < 3) return true; const B = new Set(toks(b)); const keep = A.filter(w => B.has(w) || [...B].some(x => lev(w, x) <= 1)).length; return keep / A.length >= 0.5; };
/** ¿Es una corrección razonable del original? (mismos enlaces/menciones/números/emojis, mismos saltos de línea y pocos cambios) */
export function saneFix(orig, out) {
  if (typeof out !== 'string' || !out.trim()) return false;
  const need = (orig.match(KEEP) || []), has = (out.match(KEEP) || []);
  const cnt = a => a.reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {}); const A = cnt(need), B = cnt(has);
  for (const k of Object.keys(A)) if ((B[k] || 0) < A[k]) return false;
  if ((orig.match(/\n/g) || []).length !== (out.match(/\n/g) || []).length) return false;
  const d = lev(orig, out); if (d > Math.max(14, Math.ceil(orig.length * 0.55)) || out.length > orig.length * 1.7 + 14) return false;
  return overlap(orig, out);
}
// ¿Vale la pena consultar a la IA?
export function worthAI(t) {
  if (t.length < 4 || t.length > 2000) return false;
  if ((t.match(/\p{L}/gu) || []).length < 3) return false; // solo emojis, números o símbolos
  if (/^\s*https?:\/\/\S+\s*$/.test(t) || /```/.test(t)) return false; // solo un enlace o bloque de código
  return true;
}
const cache = new Map(), inflight = new Map(); let hits = [];
function ask(t0, t) { // una sola consulta por texto: la comparten la precarga mientras se escribe y el envío
  if (cache.has(t0)) return Promise.resolve(cache.get(t0));
  if (inflight.has(t0)) return inflight.get(t0);
  const now = Date.now(); hits = hits.filter(x => now - x < 60e3); if (hits.length >= 24) return Promise.resolve(t); // límite local por minuto
  hits.push(now);
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), AUTOFIX_MS + 2500);
  const p = (async () => {
    try {
      const { data, error } = await sb.functions.invoke('ia', { body: { mode: 'fix', text: t }, signal: ctrl.signal });
      const r = !error && typeof data?.text === 'string' ? data.text.trim() : ''; const out = r && saneFix(t0, r) ? r : t;
      if (!data?.skipped && !error) { cache.set(t0, out); if (cache.size > 200) cache.delete(cache.keys().next().value); }
      return out;
    } catch { return t; } finally { clearTimeout(timer); inflight.delete(t0); }
  })();
  inflight.set(t0, p); return p;
}
const eligible = t => autofixOn() && t.trim() && worthAI(t) && navigator.onLine !== false;
/** Mientras la persona escribe y hace una pausa, se adelanta la corrección para que al enviar ya esté lista. */
export function prefetch(text, { e2e = false } = {}) { const t0 = String(text ?? ''); if (!aiOk(e2e)) return; if (t0.length >= 10 && eligible(t0)) { const lf = localFix(t0); ask(t0, saneFix(t0, lf) ? lf : t0); } }
/** Devuelve { text, orig } (orig solo si hubo cambios). Nunca lanza: ante cualquier fallo o demora devuelve el texto original. */
export async function autofix(text, { e2e = false } = {}) {
  const t0 = String(text ?? ''); const none = { text: t0, orig: null };
  if (!autofixOn() || !t0.trim()) return none;
  let t = t0; const lf = localFix(t0); if (saneFix(t0, lf)) t = lf;
  const done = r => ({ text: r, orig: r !== t0 ? t0 : null });
  if (!eligible(t) || !aiOk(e2e)) return done(t);
  try { return done(await Promise.race([ask(t0, t), new Promise(r => setTimeout(() => r(t), AUTOFIX_MS))])); } catch { return done(t); }
}
// Originales de los mensajes corregidos: solo en el teléfono de quien los escribió
const OK = () => 'duna-fixorig:' + (S.user?.id || 'anon');
const read = () => { try { return JSON.parse(localStorage.getItem(OK()) || '{}'); } catch { return {}; } };
export const getOrig = id => read()[id] || null;
export function setOrig(id, orig) {
  if (!id || !orig) return; const o = read(); o[id] = orig; const ks = Object.keys(o); if (ks.length > 300) for (const k of ks.slice(0, ks.length - 300)) delete o[k];
  try { localStorage.setItem(OK(), JSON.stringify(o)); } catch { /* lleno */ }
}
export const delOrig = id => { const o = read(); if (id in o) { delete o[id]; try { localStorage.setItem(OK(), JSON.stringify(o)); } catch {} } };
