// Saludo holograma de IA DUNA: al abrir DUNA aparece IA DUNA como un holograma corto (proyector, haz de luz, líneas de escaneo,
// parpadeo y partículas) que te saluda por tu nombre según la franja del día. Sale cada vez que abres DUNA (y al volver tras ≥5 min fuera), ~4 s, se cierra solo o al tocarlo, y no bloquea nada. Todo se calcula en el teléfono (sin IA del servidor).
// Ajustes › IA DUNA: «Saludo holograma» (activo) y «Saludo con voz» (apagado); voz solo con el reproductor único de voz.js.
import { S } from '../../services/state.js';
import { h } from '../../shared/ui.js';
import { compose, shouldGreet, duration, slotOf } from './holograma-core.js';
import { CSS } from './holograma-style.js';
const uid = () => S.user?.id || 'anon';
const KEY = () => 'duna-holo:' + uid();
const lastShown = () => { try { return +localStorage.getItem(KEY()) || 0; } catch { return 0; } };
const saveLast = t => { try { localStorage.setItem(KEY(), String(t)); } catch {} };
const pref = (k, d) => S.prefs.ia?.[k] ?? d;
export const holoOn = () => pref('holo', true) !== false;
export const holoVoz = () => pref('holoVoz', false) === true;
const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const quietNow = (d = new Date()) => { const q = S.prefs.quiet; if (!q?.on || q.a == null || q.b == null) return false; const m = d.getHours() * 60 + d.getMinutes(); return q.a <= q.b ? m >= q.a && m < q.b : m >= q.a || m < q.b; };
const soundOK = () => S.prefs.sound !== false && !quietNow();

const BUST = 'M35 12a14 14 0 1 0 .01 0zM29 40h12v10c9 2 23 9 23 34H6c0-25 14-32 23-34z';
const FIG = `<svg viewBox="0 0 70 86" aria-hidden="true"><defs><linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8FFFF" stop-opacity=".95"/><stop offset="1" stop-color="currentColor" stop-opacity=".3"/></linearGradient><clipPath id="hcp"><path d="${BUST}"/></clipPath><pattern id="hs" width="70" height="3" patternUnits="userSpaceOnUse"><rect width="70" height="1" y="1" fill="#021016" fill-opacity=".5"/></pattern></defs>
<path d="${BUST}" fill="url(#hg)" fill-opacity=".6" stroke="#D5FCFF" stroke-width="1.1" stroke-linejoin="round"/>
<g clip-path="url(#hcp)"><rect width="70" height="86" fill="url(#hs)"/><path d="M0 40h70" stroke="#fff" stroke-opacity=".25" stroke-width=".6"/></g>
<path d="M35 61l2.3 6 6 2.3-6 2.3-2.3 6-2.3-6-6-2.3 6-2.3z" fill="#fff" fill-opacity=".95"/><path d="M55 8l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="#FFE7A8"/><path d="M13 22h6M11 26h9M51 24h8" stroke="#D5FCFF" stroke-opacity=".5" stroke-width=".9" stroke-linecap="round"/></svg>`;

let el = null, timer = 0, raf = 0, token = 0, spoke = false;
function contexto() {
  const ctx = { name: (S.me?.display_name || '').trim(), reminders: [], unread: 0 };
  try { ctx.unread = [...S.chats.values()].filter(c => c.type !== 'community' && !c.archived && (c.unread > 0 || c.marked_unread)).length; } catch {}
  try { const l = JSON.parse(localStorage.getItem('duna-notas') || '[]'); ctx.reminders = (Array.isArray(l) ? l : []).filter(n => n && n.at && !n.done).map(n => ({ text: n.text, at: n.at })); } catch {}
  return ctx;
}
function sonido() {
  try {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = (sonido.c ||= new A()); const go = () => {
      if (c.state !== 'running') return false;
      const t = c.currentTime, g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); g.connect(c.destination);
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(380, t); o.frequency.exponentialRampToValueAtTime(920, t + 0.38); o.connect(g); o.start(t); o.stop(t + 0.72);
      const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.setValueAtTime(1480, t + 0.34); o2.frequency.exponentialRampToValueAtTime(1960, t + 0.5); const g2 = c.createGain(); g2.gain.setValueAtTime(0.0001, t + 0.34); g2.gain.exponentialRampToValueAtTime(0.012, t + 0.38); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.62); o2.connect(g2); g2.connect(c.destination); o2.start(t + 0.34); o2.stop(t + 0.66);
      return true;
    };
    if (!go()) c.resume?.().then(() => setTimeout(go, 30)).catch(() => {});
  } catch {}
}
function particulas(cv) {
  const ctx = cv.getContext('2d'); if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5), W = cv.clientWidth || 104, H = cv.clientHeight || 118; cv.width = W * dpr; cv.height = H * dpr; ctx.scale(dpr, dpr);
  const col = getComputedStyle(el).getPropertyValue('--hc').trim() || '#6FE8FF';
  let n = 20; const P = []; const mk = (init) => ({ x: W / 2 + (Math.random() - .5) * 52, y: init ? Math.random() * H : H - 14, v: .25 + Math.random() * .55, r: .6 + Math.random() * 1.5, a: .35 + Math.random() * .6, ph: Math.random() * 6 });
  for (let i = 0; i < n; i++) P.push(mk(true));
  let last = performance.now(), slow = 0;
  const step = now => {
    raf = requestAnimationFrame(step); const dt = Math.min(now - last, 60); last = now;
    if (dt > 30 && ++slow > 12 && P.length > 8) { P.length = 8; } // equipo lento: menos partículas
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = col;
    for (const p of P) { p.y -= p.v * dt / 16; p.ph += .05; if (p.y < 6) Object.assign(p, mk(false)); ctx.globalAlpha = p.a * Math.min(1, p.y / 40) * (.6 + .4 * Math.sin(p.ph)); ctx.beginPath(); ctx.arc(p.x + Math.sin(p.ph) * 3, p.y, p.r, 0, 6.283); ctx.fill(); }
  };
  raf = requestAnimationFrame(step);
}
/** Quita el holograma (con salida corta). */
export function dismiss(now = false) {
  const my = el; if (!my) return; token++; clearTimeout(timer); cancelAnimationFrame(raf);
  if (spoke) { spoke = false; import('./voz-control.js').then(V => { if (V.ahora().dueño === 'saludo') V.stop('saludo cerrado'); }).catch(() => {}); }
  const kill = () => { my.remove(); if (el === my) el = null; };
  if (now) { kill(); return; }
  my.classList.add('out'); setTimeout(kill, reduced() ? 260 : 400);
}
/** Muestra el saludo. opts.preview = vista previa desde Ajustes (no cuenta para el límite diario). */
export function show(now = new Date(), { preview = false, g = compose(contexto(), now) } = {}) {
  dismiss(true);
  if (!document.getElementById('holo-css')) document.head.append(h('style', { id: 'holo-css' }, CSS));
  const ms = duration(g), my = ++token;
  const card = h('button', { class: 'holo-card', type: 'button', 'aria-label': `${g.title}. ${g.line}. Toca para cerrar`, onclick: () => dismiss() });
  card.append(h('div', { class: 'holo-stage', 'aria-hidden': 'true' }, h('canvas', { class: 'holo-fx' }), h('div', { class: 'holo-beam' }), h('div', { class: 'holo-base' }, h('i'), h('i')), h('div', { class: 'holo-fig', html: FIG })),
    h('div', { class: 'holo-txt' }, h('span', { class: 'holo-ia' }, '✦ IA DUNA'), h('b', { class: 'holo-t' }, g.icon + ' ' + g.title), h('span', { class: 'holo-l' }, g.line)),
    h('span', { class: 'holo-skip', 'aria-hidden': 'true' }, 'toca para cerrar'), h('i', { class: 'holo-bar' }));
  el = h('div', { class: 'holo', id: 'holo-greet', role: 'status', 'aria-live': 'polite', dataset: { slot: g.slot, kind: g.kind }, style: { '--holo-ms': ms + 'ms' } }, card);
  document.body.append(el);
  if (!reduced()) { const cv = el.querySelector('.holo-fx'); if (cv) particulas(cv); }
  timer = setTimeout(() => { if (my === token) dismiss(); }, ms);
  if (soundOK()) sonido();
  if (holoVoz() && soundOK()) import('./voz-control.js').then(V => { if (my !== token) return; spoke = true; V.decir(g.speech, { dueño: 'saludo', prioridad: 'baja', onEnd: () => { spoke = false; } }).then(() => { spoke = false; }); }).catch(() => {});
  if (!preview) saveLast(Date.now());
  return g;
}
const ocupado = () => !S.user || !S.me || document.visibilityState !== 'visible' || el
  || document.querySelector('.sheet-wrap,.reader,.call-ui,.incoming,.viewer,.story-viewer,.auth')
  || (S.current && innerWidth < 900) || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable;
let tries = 0, pending = 0;
/**
 * Llamar al abrir DUNA (kind 'cold') y al volver a la app (kind 'resume', con hiddenMs = tiempo que estuvo fuera):
 * saluda cada vez que corresponde (ver holograma-core.js) y reintenta unos segundos si algo estorba (chat abierto, teclado, hojas).
 */
export function maybeGreet({ kind = 'cold', hiddenMs = 0 } = {}, now = () => new Date()) {
  clearTimeout(pending);
  if (!S.user || !holoOn() || !shouldGreet({ kind, hiddenMs, sinceLastMs: Date.now() - lastShown(), enabled: true })) { tries = 0; return false; }
  if (ocupado()) { if (++tries <= 8) pending = setTimeout(() => maybeGreet({ kind, hiddenMs }, now), 4000); return false; }
  tries = 0; show(now()); return true;
}
(window.__duna ||= {}).holo = { show, dismiss, maybeGreet, slotOf, last: lastShown, reset: () => { try { localStorage.removeItem(KEY()); } catch {} } };
