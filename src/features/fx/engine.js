// Motor de efectos a pantalla completa: UN solo canvas ligero encima del chat (pointer-events:none), partículas con tope,
// tiempo por delta (misma velocidad a 30 o 60 fps), se detiene solo al terminar y se retira del DOM. Sin librerías.
import { EFFECTS, FX_BY_ID, reduced } from './prefs.js';
let tailed = false, cv, cx, raf = 0, last = 0, W = 0, H = 0, dpr = 1, low = false, K = 1, P = [], run = [], frames = 0, acc = 0, degraded = false;
const R = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0], TAU = Math.PI * 2;
const MAX = () => (low ? (degraded ? 120 : 200) : (degraded ? 220 : 460));
let spk = 0, flA = 0, flC = '255,255,255', blA = 0, blC = '255,200,80', blX = 0, blY = 0;
function ensure() {
  if (cv) { if (!cv.isConnected) document.body.append(cv); return; }
  cv = document.createElement('canvas'); cv.className = 'fx-canvas'; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv); cx = cv.getContext('2d', { alpha: true });
  addEventListener('resize', () => { if (run.length) size(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(); });
}
function size() {
  low = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 2; K = degraded || low ? 0.55 : 1;
  dpr = Math.min(devicePixelRatio || 1, low ? 1 : 1.5); W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
const add = p => { if (P.length < MAX()) P.push(p); return p; };
const mk = (o) => add({ x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, drag: 0, life: 2, age: 0, s: 8, rot: 0, vr: 0, sh: 'circ', col: '#fff', sway: 0, sf: 0, ph: R(0, TAU), fade: 0.35, grow: 0, ...o });
const n = c => Math.max(1, Math.round(c * K * (low ? 1.15 : 1.8))); // v120: más denso; baja solo si el teléfono no da
const PAL = { confetti: ['#FF4D6D', '#FFD93D', '#2DD4BF', '#7C5CFF', '#FF8A1F', '#4DA3FF', '#B8FF6A'], hearts: ['#FF4D6D', '#FF8FB1', '#E8467C', '#FFB3C7', '#FF2E7A'], leaves: ['#1FA36B', '#0B6E4F', '#58C46B', '#2F9E44', '#A3D95B'], butterfly: ['#1E7BFF', '#3FA0FF', '#FF9F1A', '#FFD93D', '#B14CFF'], fire: ['#FF3B00', '#FF7A00', '#FFB400', '#FFE066'], gold: ['#FFD93D', '#FFC107', '#FFFFFF', '#FFB300', '#FFE9A8'], smoke: ['#E5E7EB', '#CBD5E1', '#F1F5F9', '#94A3B8'], neon: ['#00F0FF', '#FF2EC4', '#B8FF6A', '#FFEE33', '#9B6BFF'], star: ['#FFF3B0', '#FFFFFF', '#FFD66B', '#C9F6FF'] };

// ---------- formas ----------
function heart(c, s) { c.beginPath(); c.moveTo(0, s * .35); c.bezierCurveTo(-s, -s * .2, -s * .55, -s * .95, 0, -s * .42); c.bezierCurveTo(s * .55, -s * .95, s, -s * .2, 0, s * .35); c.fill(); }
function star4(c, s) { c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(0, 0, s, 0); c.quadraticCurveTo(0, 0, 0, s); c.quadraticCurveTo(0, 0, -s, 0); c.quadraticCurveTo(0, 0, 0, -s); c.fill(); }
function leaf(c, s) { c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * .9, -s * .2, 0, s); c.quadraticCurveTo(-s * .9, -s * .2, 0, -s); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -s); c.lineTo(0, s); c.stroke(); }
function wings(c, s, t, fs) {
  const f = .35 + .65 * Math.abs(Math.sin(t * fs));
  for (const d of [-1, 1]) { c.save(); c.scale(d * f, 1); c.beginPath(); c.ellipse(s * .55, -s * .25, s * .55, s * .75, -.5, 0, TAU); c.fill(); c.beginPath(); c.ellipse(s * .42, s * .4, s * .34, s * .46, .5, 0, TAU); c.fill(); c.restore(); }
  c.fillStyle = '#10142B'; c.fillRect(-s * .06, -s * .5, s * .12, s * 1.1);
}
function draw(p) {
  const k = p.age / p.life, a = Math.max(0, Math.min(1, k < .12 ? k / .12 : k > 1 - p.fade ? (1 - k) / p.fade : 1)) * (p.al ?? 1);
  if (a <= 0.01) return; const c = cx; c.save(); c.globalAlpha = a; c.translate(p.x, p.y); if (p.rot) c.rotate(p.rot); c.fillStyle = p.col;
  const s = p.s * (1 + p.grow * k);
  if (p.gl && !degraded && P.length < 170) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * .22; c.beginPath(); c.arc(0, 0, s * 2.6, 0, TAU); c.fill(); c.restore(); }
  switch (p.sh) {
    case 'rect': c.scale(1, Math.abs(Math.cos(p.age * 7 + p.ph)) * .9 + .1); c.fillRect(-s / 2, -s / 3, s, s * .66); break;
    case 'heart': heart(c, s); break;
    case 'star': star4(c, s * (.6 + .4 * Math.sin(p.age * 6 + p.ph))); break;
    case 'leaf': leaf(c, s); break;
    case 'wing': wings(c, s, p.age, p.fs); break;
    case 'bubble': c.strokeStyle = p.col; c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, s, 0, TAU); c.stroke(); c.globalAlpha = a * .18; c.fill(); c.globalAlpha = a * .8; c.fillStyle = '#fff'; c.beginPath(); c.arc(-s * .35, -s * .35, s * .18, 0, TAU); c.fill(); break;
    case 'ember': c.globalCompositeOperation = 'lighter'; c.beginPath(); c.arc(0, 0, s * (1 - k * .6), 0, TAU); c.fill(); break;
    case 'spark': c.globalCompositeOperation = 'lighter'; c.strokeStyle = p.col; c.lineWidth = p.lw || 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-p.vx * .045, -p.vy * .045); c.lineTo(0, 0); c.stroke(); break;
    case 'ring': c.globalCompositeOperation = 'lighter'; c.strokeStyle = p.col; c.lineWidth = 3 * (1 - k) + 1; c.beginPath(); c.arc(0, 0, s * (.1 + k * 1.2), 0, TAU); c.stroke(); break;
    case 'note': c.font = `800 ${s}px system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.ch, 0, 0); break;
    case 'shock': c.globalCompositeOperation = 'lighter'; c.strokeStyle = p.col; c.lineWidth = Math.max(1, (p.lw || 16) * (1 - k)); c.beginPath(); c.arc(0, 0, s * (.05 + k * 1.1), 0, TAU); c.stroke(); break;
    case 'smoke': c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill(); break;
    case 'drop': c.beginPath(); c.moveTo(0, -s * 1.5); c.quadraticCurveTo(s * 1.1, s * .3, 0, s); c.quadraticCurveTo(-s * 1.1, s * .3, 0, -s * 1.5); c.fill(); break;
    case 'flake': c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill(); break;
    default: c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill();
  }
  c.restore();
}
function step(p, dt) {
  p.age += dt; p.vx += p.ax * dt; p.vy += p.ay * dt; if (p.drag) { const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= d; }
  p.x += p.vx * dt + (p.sway ? Math.sin(p.age * p.sf + p.ph) * p.sway * dt : 0); p.y += p.vy * dt; p.rot += p.vr * dt; return p.age < p.life;
}

// ---------- efectos ----------
const FX = {
  confetti: { init() { for (const [x, d] of [[0, 1], [W, -1]]) for (let i = 0; i < n(46); i++) { const a = R(-1.35, -.75); mk({ x, y: H * .92, vx: Math.cos(a) * R(300, 720) * d, vy: Math.sin(a) * R(520, 980), ay: 760, drag: .9, sh: 'rect', s: R(7, 13), col: pick(PAL.confetti), rot: R(0, TAU), vr: R(-9, 9), life: R(2.2, 3.4) }); } }, tick(dt, t) { if (t < 1.4 && Math.random() < dt * 40) mk({ x: R(0, W), y: -10, vy: R(80, 180), ay: 120, sh: 'rect', s: R(7, 12), col: pick(PAL.confetti), rot: R(0, TAU), vr: R(-7, 7), sway: R(20, 60), sf: R(2, 4), life: R(2.6, 3.6) }); } },
  fireworks: { init(f) { f.sched = [0, .45, 1.05, 1.7, 2.3].map(t => ({ t, x: R(W * .18, W * .82), y: R(H * .18, H * .5), col: pick(PAL.neon.concat(PAL.confetti)) })); }, tick(dt, t, f) { for (const s of f.sched) if (!s.done && t >= s.t) { s.done = 1; const col2 = pick(PAL.confetti); for (let i = 0; i < n(34); i++) { const a = (i / 34) * TAU + R(-.05, .05), v = R(110, 270); mk({ x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 130, drag: 1.1, sh: 'spark', gl: 1, col: i % 3 ? s.col : col2, life: R(.9, 1.7), lw: 2.8, fade: .6 }); } mk({ x: s.x, y: s.y, sh: 'ring', s: 90, col: s.col, life: .55, fade: .6 }); } } },
  hearts: { init() { for (let i = 0; i < n(26); i++) mk({ x: R(0, W), y: R(-H * .4, -10), vy: R(90, 190), sh: 'heart', s: R(10, 24), col: pick(PAL.hearts), sway: R(14, 40), sf: R(1.5, 3), rot: R(-.4, .4), life: R(3, 4.4), fade: .2 }); }, tick(dt, t) { if (t < 1.6 && Math.random() < dt * 14) mk({ x: R(0, W), y: -12, vy: R(90, 190), sh: 'heart', s: R(10, 24), col: pick(PAL.hearts), sway: R(14, 40), sf: R(1.5, 3), life: R(3, 4.2), fade: .2 }); } },
  fire: { glow: true, init() { }, tick(dt, t) { if (t < 2.1) for (let i = 0; i < n(3); i++) if (Math.random() < dt * 60) mk({ x: R(0, W), y: H + 6, vy: -R(160, 420), vx: R(-30, 30), ay: -60, sh: 'ember', gl: 1, s: R(3, 9), col: pick(PAL.fire), sway: R(20, 60), sf: R(3, 6), life: R(.9, 1.9), fade: .5 }); }, draw(c, t, f) { const a = Math.max(0, Math.min(1, t < .4 ? t / .4 : t > f.dur - 1 ? (f.dur - t) / 1 : 1)) * .75, g = c.createLinearGradient(0, H, 0, H * .4); g.addColorStop(0, `rgba(255,90,0,${a})`); g.addColorStop(.5, `rgba(255,140,0,${a * .4})`); g.addColorStop(1, 'rgba(255,200,0,0)'); c.fillStyle = g; c.fillRect(0, H * .4, W, H * .6); } },
  lightning: { shake: 0.6, init(f) { f.fl = [0, .3, .62, 1.2, 1.5].map(t => ({ t, x: R(W * .15, W * .85), d: 0 })); }, tick() { }, draw(c, t, f) {
    for (const b of f.fl) { const e = t - b.t; if (e < 0 || e > .28) continue; const a = 1 - e / .28; c.save(); c.globalAlpha = a * .45; c.fillStyle = '#EAF2FF'; c.fillRect(0, 0, W, H); c.restore();
      if (!b.pts) { b.pts = [[b.x, 0]]; let x = b.x, y = 0; while (y < H * R(.55, .85)) { x += R(-40, 40); y += R(30, 70); b.pts.push([x, y]); } }
      c.save(); c.globalAlpha = a; c.lineJoin = 'round'; c.lineCap = 'round'; c.globalCompositeOperation = 'lighter'; for (const [w, col] of [[10, 'rgba(120,160,255,.35)'], [3, '#fff']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); b.pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.stroke(); } c.restore(); } } },
  butterflies: { init() { for (let i = 0; i < n(13); i++) mk({ x: R(0, W), y: H + R(10, 90), vy: -R(70, 150), sh: 'wing', s: R(14, 30), col: i % 4 ? PAL.butterfly[i % 2] : pick(PAL.butterfly), fs: R(9, 14), sway: R(40, 110), sf: R(1.2, 2.6), life: R(3.4, 4.6), fade: .25 }); } },
  leaves: { init() { for (let i = 0; i < n(30); i++) mk({ x: R(0, W), y: R(-H * .5, -10), vy: R(70, 170), sh: 'leaf', s: R(9, 20), col: pick(PAL.leaves), rot: R(0, TAU), vr: R(-3, 3), sway: R(30, 90), sf: R(1.2, 2.8), life: R(3, 4.2), fade: .25 }); }, tick(dt, t) { if (t < 1.8 && Math.random() < dt * 12) mk({ x: R(0, W), y: -14, vy: R(70, 170), sh: 'leaf', s: R(9, 20), col: pick(PAL.leaves), vr: R(-3, 3), sway: R(30, 90), sf: R(1.2, 2.8), life: R(3, 4) }); } },
  shake: { shake: 0.9, init() { for (let i = 0; i < 3; i++) mk({ x: W / 2, y: H / 2, sh: 'ring', s: Math.min(W, H) * .6, col: '#fff', life: .7 + i * .12, fade: .5, al: .7 }); }, tick(dt, t) { if (t < 1.5 && Math.random() < dt * 40) mk({ x: R(0, W), y: -10, vy: R(200, 420), ay: 900, sh: 'rect', s: R(4, 10), col: pick(['#94A3B8', '#64748B', '#CBD5E1', '#78716C']), rot: R(0, TAU), vr: R(-8, 8), life: R(1, 1.6) }); } },
  stars: { init() { for (let i = 0; i < n(30); i++) mk({ x: R(0, W), y: R(0, H), sh: 'star', s: R(6, 17), col: pick(PAL.star), life: R(1.2, 2.6), ph: R(0, TAU), fade: .4, rot: R(0, .6) }); }, tick(dt, t) { if (t < 1.6 && Math.random() < dt * 14) mk({ x: R(0, W), y: R(0, H), sh: 'star', s: R(6, 17), col: pick(PAL.star), life: R(1, 2) }); } },
  bubbles: { init() { for (let i = 0; i < n(30); i++) mk({ x: R(0, W), y: H + R(10, H * .5), vy: -R(70, 190), sh: 'bubble', s: R(7, 26), col: pick(['#9ADBFF', '#C9F6FF', '#B9A7FF', '#FFC3DA']), sway: R(14, 40), sf: R(1.5, 3), life: R(2.6, 4), fade: .3 }); } },
  notes: { init() { for (let i = 0; i < n(20); i++) mk({ x: R(0, W), y: H + R(10, H * .4), vy: -R(80, 190), sh: 'note', ch: pick(['♪', '♫', '♩', '♬']), s: R(22, 42), col: pick(PAL.confetti), sway: R(20, 60), sf: R(2, 4), rot: R(-.4, .4), life: R(2.6, 3.8), fade: .3 }); } },
  neon: { init() { for (let i = 0; i < 5; i++) mk({ x: W / 2, y: H / 2, sh: 'ring', s: Math.max(W, H) * .55, col: PAL.neon[i % 5], life: 1.3 + i * .18, fade: .5, al: .9, ph: i }); for (let i = 0; i < n(16); i++) { const a = R(0, TAU); mk({ x: W / 2, y: H / 2, vx: Math.cos(a) * R(200, 520), vy: Math.sin(a) * R(200, 520), sh: 'spark', col: pick(PAL.neon), life: R(.8, 1.4), lw: 2.4, fade: .6 }); } }, tick() { }, draw(c, t, f) { const a = Math.max(0, 1 - t / 1.6) * .35; c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = `rgba(0,240,255,${a})`; c.lineWidth = 1; for (let i = 0; i < 12; i++) { const y = H * (i / 12) + (t * 80) % (H / 12); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } c.restore(); } },
  smoke: { init() { }, tick(dt, t) { if (t < 2.4 && Math.random() < dt * 24) { const x = pick([W * .15, W * .5, W * .85]) + R(-40, 40); mk({ x, y: H + 10, vx: R(-20, 20), vy: -R(70, 160), sh: 'smoke', s: R(26, 52), grow: R(1.8, 3.2), col: pick(PAL.smoke), al: .3, sway: R(20, 50), sf: R(.8, 1.8), life: R(2.6, 3.6), fade: .6 }); } }, draw(c, t, f) { const a = Math.max(0, Math.min(1, t < .5 ? t / .5 : t > f.dur - 1 ? (f.dur - t) : 1)) * .13; c.fillStyle = `rgba(210,215,225,${a})`; c.fillRect(0, 0, W, H); } },
  cheers: { init() { for (const [x, d] of [[W * .08, 1], [W * .92, -1]]) for (let i = 0; i < n(26); i++) { const a = R(-1.3, -.8); mk({ x, y: H * .8, vx: Math.cos(a) * R(260, 600) * d, vy: Math.sin(a) * R(480, 860), ay: 700, drag: .8, sh: 'rect', s: R(6, 11), col: pick(PAL.gold), rot: R(0, TAU), vr: R(-9, 9), life: R(2, 3) }); } for (let i = 0; i < n(14); i++) mk({ x: R(W * .2, W * .8), y: H + R(5, 60), vy: -R(110, 240), sh: 'bubble', s: R(4, 11), col: '#FFE9A8', sway: R(10, 24), sf: R(2, 4), life: R(2, 3), fade: .3 }); mk({ x: W / 2, y: H * .4, sh: 'star', s: 46, col: '#FFFFFF', life: .8, fade: .6 }); mk({ x: W / 2, y: H * .4, sh: 'ring', s: 110, col: '#FFD93D', life: .6, fade: .6 }); }, tick(dt, t) { if (t > .9 && t < 1.5 && Math.random() < dt * 10) mk({ x: R(W * .2, W * .8), y: R(H * .2, H * .6), sh: 'star', s: R(7, 15), col: pick(PAL.gold), life: R(.6, 1.1) }); } },
  sob: { init() { }, tick(dt, t) { if (t < 2.4) for (let i = 0; i < n(2); i++) if (Math.random() < dt * 34) mk({ x: R(0, W), y: -12, vy: R(260, 520), ay: 300, sh: 'drop', s: R(3, 6), col: pick(['#7DD3FC', '#38BDF8', '#BAE6FD']), life: 2.2, fade: .1 }); }, draw(c, t, f) { const a = Math.max(0, Math.min(1, t < .5 ? t / .5 : t > f.dur - 1 ? (f.dur - t) : 1)) * .22; c.fillStyle = `rgba(15,40,90,${a})`; c.fillRect(0, 0, W, H); const lv = H * (1 - Math.min(.22, t * .09) * (t > f.dur - 1 ? (f.dur - t) : 1)); c.fillStyle = `rgba(56,189,248,${(a * 1.6).toFixed(3)})`; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 16) c.lineTo(x, lv + Math.sin(x / 40 + t * 5) * 8); c.lineTo(W, H); c.fill(); } },
  snow: { init() { for (let i = 0; i < n(34); i++) mk({ x: R(0, W), y: R(-H * .5, -10), vy: R(50, 120), sh: 'flake', s: R(2, 5), col: '#fff', sway: R(10, 30), sf: R(1, 2.4), life: R(3.4, 4.6), fade: .25 }); }, tick(dt, t) { if (t < 2 && Math.random() < dt * 14) mk({ x: R(0, W), y: -8, vy: R(50, 120), sh: 'flake', s: R(2, 5), col: '#fff', sway: R(10, 30), sf: R(1, 2.4), life: R(3.2, 4.2) }); } },
};
// ---------- impacto (v120): destello, onda expansiva, brillo central, sacudida + zoom de cámara, ráfagas en capas ----------
// [color principal (rgb), colores de la ráfaga, momentos del golpe (s), fuerza de la sacudida (px), zoom]
const IMPACT = {
  confetti: ['255,217,61', PAL.confetti, [0, .55], 9, .05], fireworks: ['255,255,255', PAL.neon.concat(PAL.confetti), [.45, 1.05, 1.7, 2.3], 10, .04], hearts: ['255,77,109', PAL.hearts, [0, .32], 8, .06],
  fire: ['255,110,0', PAL.fire, [0, .5, 1.1], 12, .05], lightning: ['220,235,255', ['#fff', '#BFD7FF', '#7FB2FF'], [0, .3, .62, 1.2], 16, .04], butterflies: ['80,160,255', PAL.butterfly, [0], 5, .03],
  leaves: ['60,190,110', PAL.leaves, [0], 6, .03], shake: ['255,255,255', ['#fff', '#CBD5E1', '#94A3B8'], [0, .35, .7, 1.1], 22, .07], stars: ['255,240,170', PAL.star, [0, .6], 7, .05],
  bubbles: ['150,220,255', ['#9ADBFF', '#C9F6FF', '#B9A7FF'], [0], 5, .03], notes: ['255,77,109', PAL.confetti, [0, .45, .9], 8, .045], neon: ['0,240,255', PAL.neon, [0, .4, .8], 10, .05],
  snow: ['230,245,255', ['#fff', '#DFF3FF'], [0], 4, .02], smoke: ['220,225,235', PAL.smoke, [0], 7, .04], cheers: ['255,210,60', PAL.gold, [0, .4], 11, .06], sob: ['90,160,255', ['#7DD3FC', '#38BDF8', '#BAE6FD'], [0, .6], 9, .03],
};
export function burst(x, y, cols, k = 1) {
  for (let i = 0; i < n(26 * k); i++) { const a = R(0, TAU), v = R(240, 820); mk({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 260, drag: 1.6, sh: i % 3 ? 'spark' : 'star', s: R(5, 11), col: pick(cols), life: R(.6, 1.2), fade: .6, lw: R(2, 3.6), gl: 1 }); }
  for (let i = 0; i < n(10 * k); i++) { const a = R(0, TAU), v = R(90, 300); mk({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, ay: 520, drag: .6, sh: 'rect', s: R(7, 13), col: pick(cols), rot: R(0, TAU), vr: R(-10, 10), life: R(1.2, 2) }); }
}
function hit(id, x, y) {
  const I = IMPACT[id]; if (!I) return; const [c, cols, , amp, zm] = I;
  flA = Math.max(flA, id === 'lightning' || id === 'shake' ? .7 : .45); flC = c; blA = 1; blC = c; blX = x; blY = y;
  mk({ x, y, sh: 'shock', s: Math.hypot(W, H) * .75, col: `rgb(${c})`, life: .7, fade: .7, lw: 22 }); mk({ x, y, sh: 'shock', s: Math.hypot(W, H) * .5, col: '#fff', life: .5, fade: .7, lw: 10 });
  burst(x, y, cols, id === 'fireworks' ? .45 : 1); cam(amp, zm);
}
export function cam(amp, zm = 0) {
  const el = document.getElementById('conv') || document.querySelector('main') ; if (!el || !el.animate || reduced()) return; const k = [];
  for (let i = 0; i <= 12; i++) { const d = 1 - i / 12; k.push({ transform: i === 12 ? 'none' : `translate(${(R(-1, 1) * amp * d).toFixed(1)}px,${(R(-1, 1) * amp * d * .7).toFixed(1)}px) scale(${(1 + zm * (i < 2 ? 1 : d * d)).toFixed(3)}) rotate(${(R(-1, 1) * amp * .05 * d).toFixed(2)}deg)` }); }
  try { el.animate(k, { duration: 560, easing: 'cubic-bezier(.2,.8,.3,1)' }); } catch {}
}
function overlay(c) {
  if (blA > .01) { c.save(); c.globalCompositeOperation = 'lighter'; const r = Math.max(W, H) * .55, g = c.createRadialGradient(blX, blY, 0, blX, blY, r); g.addColorStop(0, `rgba(${blC},${(blA * .55).toFixed(3)})`); g.addColorStop(.4, `rgba(${blC},${(blA * .18).toFixed(3)})`); g.addColorStop(1, `rgba(${blC},0)`); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore(); }
  if (flA > .01) { c.save(); c.fillStyle = `rgba(${flC},${flA.toFixed(3)})`; c.fillRect(0, 0, W, H); c.restore(); }
  // viñeta de color mientras dura el efecto
  if (run.length && !degraded) { const f = run[run.length - 1], I = IMPACT[f.id]; if (I) { const a = Math.max(0, Math.min(1, f.t / .3, (f.dur - f.t) / .6)) * .32, g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75); g.addColorStop(0, `rgba(${I[0]},0)`); g.addColorStop(1, `rgba(${I[0]},${a.toFixed(3)})`); c.fillStyle = g; c.fillRect(0, 0, W, H); } }
}
// chispas desde un punto (botón Enviar)
export function sparks(x, y, col) { if (reduced()) return; ensure(); size(); for (let i = 0; i < n(18); i++) { const a = R(-Math.PI, 0) + R(-.5, .5), v = R(80, 260); mk({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 380, drag: 1.4, sh: i % 2 ? 'star' : 'spark', s: R(4, 9), col: col || pick(PAL.star), life: R(.5, .9), fade: .6, lw: 2 }); } kick(); }

export function play(id, opt = {}) {
  const def = FX_BY_ID[id], fx = FX[id]; if (!def || !fx || reduced() || document.hidden) return false;
  ensure(); size(); if (run.length >= 2) run.shift(); const f = { id, dur: def.dur, t: 0, ...fx, hx: opt.x ?? W / 2, hy: opt.y ?? H * .42, hits: (IMPACT[id]?.[2] || []).slice() }; run.push(f); fx.init?.(f);
  if (fx.shake) shake(fx.shake); kick(); return true;
}
function shake(d) { const el = document.getElementById('conv'); if (!el) return; el.style.setProperty('--fxd', d + 's'); el.classList.remove('fx-shake'); void el.offsetWidth; el.classList.add('fx-shake'); setTimeout(() => el.classList.remove('fx-shake'), d * 1000 + 80); }
function kick() { cv.style.display = 'block'; if (!raf) { last = 0; frames = 0; acc = 0; spk = 0; raf = requestAnimationFrame(frame); } }
function stopAll() { run = []; P = []; flA = blA = 0; if (raf) cancelAnimationFrame(raf); raf = 0; if (cv) { cx.clearRect(0, 0, cv.width, cv.height); cv.style.display = 'none'; } }
function frame(ts) {
  raf = 0; const dt = Math.min(.05, last ? (ts - last) / 1000 : .016); last = ts;
  // si el teléfono va justo (>30 ms por cuadro), se reducen partículas a la mitad una sola vez
  if (!degraded && frames > 3 && dt > .04 && ++spk >= 3) { degraded = true; K = .55; if (P.length > 80) P.length = Math.floor(P.length * .6); }
  if (!degraded && ++frames > 6) { acc += dt; if (frames === 26) { if (acc / 20 > .03) { degraded = true; K = .55; if (P.length > 50) P.length = Math.floor(P.length / 2); } } }
  cx.clearRect(0, 0, W, H);
  flA *= Math.pow(.002, dt); blA *= Math.pow(.08, dt);
  for (const f of run) { f.t += dt; while (f.hits.length && f.t >= f.hits[0]) { f.hits.shift(); hit(f.id, f.id === 'fireworks' ? R(W * .2, W * .8) : f.hx, f.id === 'fireworks' ? R(H * .2, H * .5) : f.hy); } f.tick?.(dt, f.t, f); }
  for (const f of run) f.draw?.(cx, f.t, f);
  const alive = []; for (const p of P) if (step(p, dt)) { draw(p); alive.push(p); } P = alive; overlay(cx);
  run = run.filter(f => f.t < f.dur);
  if (!run.length && !tailed) { tailed = true; for (const p of P) p.life = Math.min(p.life, p.age + .7); } else if (run.length) tailed = false; // nada se queda animando: tras la duración del efecto, las partículas se apagan en <1 s
  if (run.length || P.length || flA > .01 || blA > .01) raf = requestAnimationFrame(frame); else stopAll();
}
export const active = () => !!raf;
export const EFFECT_IDS = EFFECTS.map(e => e.id);
