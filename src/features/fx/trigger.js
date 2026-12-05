// Disparo de efectos: al ENVIAR (con chispas en el botón y brillo del cuadro de texto) y al VER un mensaje recibido (una sola vez).
// El efecto viaja en el mensaje (meta.fx dentro del contenido cifrado en chats directos); un cliente viejo solo ve el sticker/emoji normal.
import { S } from '../../services/state.js';
import { fxPrefs, reduced, fxSeen, fxMark, FX_BY_ID, is18, can18 } from './prefs.js';
(window.__duna ||= {}).playFx = (id, o) => playFx(id, o); // gancho para pruebas
let lastAt = 0, io = null; const map = new WeakMap();
const LOG = () => ((window.__duna ||= {}).fxLog ||= []);
/** Reproduce un efecto completo: pantalla + sonido + vibración. from: 'send' | 'recv' | 'preview' */
export async function playFx(id, { from = 'recv', origin = null, stk = null, el = null } = {}) {
  const def = FX_BY_ID[id]; const p = fxPrefs(); if (!def || (!p.on && from !== 'preview') || document.hidden) return false;
  const rec = { id, from, canvas: false, snd: false, vib: false, at: Date.now() }; const L = LOG(); L.push(rec); if (L.length > 30) L.shift();
  if (p.vib && navigator.vibrate) { try { rec.vib = navigator.vibrate(def.vib); } catch {} }
  if (p.snd) import('./sound.js').then(m => { rec.snd = m.playSound(id); }).catch(() => {});
  if (!reduced()) {
    const E = await import('./engine.js'); const land = stk && !(is18(stk) && !can18()) ? jumpOut(stk, el, from) : null; rec.canvas = E.play(id, land || {}); if (land) rec.jump = true;
    if (from === 'send') { const b = origin || document.getElementById('send-btn'); if (b) { const r = b.getBoundingClientRect(); E.sparks(r.left + r.width / 2, r.top + r.height / 2); } glow(); }
  }
  return rec;
}
// El muñeco SALTA del globo a la pantalla: crece con rebote al centro, se queda bailando ~1,6 s y vuelve a su sitio.
const JUMP = (window.__duna ||= {}).jumps = [];
function jumpOut(stk, el, from) {
  const im = new Image(); im.className = 'fx-jump'; im.alt = ''; im.setAttribute('aria-hidden', 'true');
  (stk.startsWith('x-') ? import('./packs18.js').then(m => m.packUrl18(stk)) : import('./packs.js').then(m => m.packUrl(stk))).then(u => { if (u) im.src = u.replace(encodeURIComponent('class="ent"'), encodeURIComponent('class="jmp"')); else im.remove(); });
  const S = Math.round(Math.min(innerWidth * .8, innerHeight * .5, 380)), x = innerWidth / 2, y = innerHeight * .42;
  let r = el?.isConnected ? el.getBoundingClientRect() : null; if (!r || !r.width) { const b = document.querySelector('.comp-box') || document.getElementById('send-btn'); const q = b?.getBoundingClientRect(); r = { left: (q ? q.left + q.width / 2 : x) - 60, top: (q ? q.top : innerHeight - 90) - 120, width: 120, height: 120 }; }
  Object.assign(im.style, { left: x - S / 2 + 'px', top: y - S / 2 + 'px', width: S + 'px', height: S + 'px' }); document.body.append(im);
  const sc = r.width / S, dx = r.left + r.width / 2 - x, dy = r.top + r.height / 2 - y, o = `translate(${dx}px,${dy}px) scale(${sc})`;
  const a = im.animate([{ transform: o, opacity: .9 }, { transform: 'translate(0,-30px) scale(1.18,.86) rotate(-6deg)', opacity: 1, offset: .14 }, { transform: 'translate(0,8px) scale(.92,1.08) rotate(4deg)', offset: .22 }, { transform: 'scale(1.04,.97)', offset: .3 }, { transform: 'translateY(-10px) rotate(-3deg)', offset: .45 }, { transform: 'translateY(0) rotate(3deg)', offset: .6 }, { transform: 'scale(1.06) rotate(0)', offset: .74 }, { transform: o, opacity: .95, offset: .94 }, { transform: o, opacity: 0 }], { duration: 2600, easing: 'cubic-bezier(.3,.7,.3,1)' });
  JUMP.push({ stk, from, at: Date.now() }); if (JUMP.length > 10) JUMP.shift();
  a.onfinish = a.oncancel = () => im.remove(); setTimeout(() => im.remove(), 3200);
  return { x, y: y + S * .1 };
}
function glow() { const el = document.querySelector('.comp-box'); if (!el) return; el.classList.remove('fx-glow'); void el.offsetWidth; el.classList.add('fx-glow'); setTimeout(() => el.classList.remove('fx-glow'), 1400); }
/** Observa un mensaje recibido: cuando se ve (≥60 %) y no se ha visto, suena el efecto una sola vez. */
export function fxWatch(row, m) {
  if (!m?.meta?.fx || m.sender_id === S.user?.id || m.deleted_for_all || !FX_BY_ID[m.meta.fx] || fxSeen(m) || (is18(m.meta.stk) && !can18())) return;
  if (Date.now() - Date.parse(m.created_at) > 3 * 864e5) return;
  if (!io) io = new IntersectionObserver(es => { for (const e of es) {
    if (!e.isIntersecting || e.intersectionRatio < .6 || document.hidden) continue; const mm = map.get(e.target); if (!mm) continue; io.unobserve(e.target); map.delete(e.target);
    if (fxSeen(mm) || (is18(mm.meta?.stk) && !can18())) continue; fxMark(mm);
    if (Date.now() - lastAt < 2500) continue; lastAt = Date.now(); playFx(mm.meta.fx, { from: 'recv', stk: mm.meta.stk || null, el: e.target.querySelector?.('img.pk') || null });
  } }, { threshold: [.6] });
  map.set(row, m); io.observe(row);
}
