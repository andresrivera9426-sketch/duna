// Disparo de efectos: al ENVIAR (con chispas en el botón y brillo del cuadro de texto) y al VER un mensaje recibido (una sola vez).
// El efecto viaja en el mensaje (meta.fx dentro del contenido cifrado en chats directos); un cliente viejo solo ve el sticker/emoji normal.
import { S } from '../../services/state.js';
import { fxPrefs, reduced, fxSeen, fxMark, FX_BY_ID, is18, can18 } from './prefs.js';
(window.__duna ||= {}).playFx = (id, o) => playFx(id, o); // gancho para pruebas
let lastAt = 0, io = null; const map = new WeakMap();
const LOG = () => ((window.__duna ||= {}).fxLog ||= []);
/** Reproduce un efecto completo: pantalla + sonido + vibración. from: 'send' | 'recv' | 'preview' */
export async function playFx(id, { from = 'recv', origin = null } = {}) {
  const def = FX_BY_ID[id]; const p = fxPrefs(); if (!def || (!p.on && from !== 'preview') || document.hidden) return false;
  const rec = { id, from, canvas: false, snd: false, vib: false, at: Date.now() }; const L = LOG(); L.push(rec); if (L.length > 30) L.shift();
  if (p.vib && navigator.vibrate) { try { rec.vib = navigator.vibrate(def.vib); } catch {} }
  if (p.snd) import('./sound.js').then(m => { rec.snd = m.playSound(id); }).catch(() => {});
  if (!reduced()) {
    const E = await import('./engine.js'); rec.canvas = E.play(id);
    if (from === 'send') { const b = origin || document.getElementById('send-btn'); if (b) { const r = b.getBoundingClientRect(); E.sparks(r.left + r.width / 2, r.top + r.height / 2); } glow(); }
  }
  return rec;
}
function glow() { const el = document.querySelector('.comp-box'); if (!el) return; el.classList.remove('fx-glow'); void el.offsetWidth; el.classList.add('fx-glow'); setTimeout(() => el.classList.remove('fx-glow'), 1400); }
/** Observa un mensaje recibido: cuando se ve (≥60 %) y no se ha visto, suena el efecto una sola vez. */
export function fxWatch(row, m) {
  if (!m?.meta?.fx || m.sender_id === S.user?.id || m.deleted_for_all || !FX_BY_ID[m.meta.fx] || fxSeen(m) || (is18(m.meta.stk) && !can18())) return;
  if (Date.now() - Date.parse(m.created_at) > 3 * 864e5) return;
  if (!io) io = new IntersectionObserver(es => { for (const e of es) {
    if (!e.isIntersecting || e.intersectionRatio < .6 || document.hidden) continue; const mm = map.get(e.target); if (!mm) continue; io.unobserve(e.target); map.delete(e.target);
    if (fxSeen(mm) || (is18(mm.meta?.stk) && !can18())) continue; fxMark(mm);
    if (Date.now() - lastAt < 2500) continue; lastAt = Date.now(); playFx(mm.meta.fx, { from: 'recv' });
  } }, { threshold: [.6] });
  map.set(row, m); io.observe(row);
}
