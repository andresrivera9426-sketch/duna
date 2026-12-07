// Motor de efectos a pantalla completa (v121): UN canvas ligero encima del chat (pointer-events:none), partículas con tope,
// tiempo por delta (misma velocidad a 30 o 60 fps), calidad adaptativa y parada automática. Sin librerías.
// v121: cada efecto tiene FIRMA propia → partículas distintas, física distinta, comportamiento de pantalla distinto
// (sacudida, zoom, latido, onda, inclinación, cámara lenta, destello de color…) y ritmo distinto.
import { EFFECTS, FX_BY_ID, reduced } from './prefs.js';
let tailed = false, cv, cx, raf = 0, last = 0, W = 0, H = 0, dpr = 1, low = false, K = 1, P = [], run = [], frames = 0, acc = 0, degraded = false, spk = 0, TS = 1;
const R = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0], TAU = Math.PI * 2;
const MAX = () => (low ? (degraded ? 120 : 190) : (degraded ? 200 : 380));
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
const n = c => Math.max(1, Math.round(c * K * (low ? 1.05 : 1.5)));
const env = (t, d, a = .35, b = .8) => Math.max(0, Math.min(1, t / a, (d - t) / b));
const PAL = { confetti: ['#FF4D6D', '#FFD93D', '#2DD4BF', '#7C5CFF', '#FF8A1F', '#4DA3FF', '#B8FF6A'], hearts: ['#FF4D6D', '#FF8FB1', '#E8467C', '#FFB3C7', '#FF2E7A'], leaves: ['#1FA36B', '#0B6E4F', '#58C46B', '#2F9E44', '#A3D95B'], butterfly: ['#1E7BFF', '#3FA0FF', '#FF9F1A', '#FFD93D', '#B14CFF'], fire: ['#FF3B00', '#FF7A00', '#FFB400', '#FFE066'], gold: ['#FFD93D', '#FFC107', '#FFFFFF', '#FFB300', '#FFE9A8'], smoke: ['#E5E7EB', '#CBD5E1', '#F1F5F9', '#94A3B8'], neon: ['#00F0FF', '#FF2EC4', '#B8FF6A', '#FFEE33', '#9B6BFF'], star: ['#FFF3B0', '#FFFFFF', '#FFD66B', '#C9F6FF'], water: ['#7DD3FC', '#38BDF8', '#BAE6FD', '#0EA5E9'] };

// ---------- emojis como partículas (se dibujan UNA vez en un lienzo pequeño y se reutilizan) ----------
const EMO = new Map();
// llama: degradado pintado UNA vez por color en un lienzo pequeño (antes: un degradado nuevo por partícula y cuadro → 45 fps en gama baja)
const FLB = new Map(); function flameBmp(col) { let b = FLB.get(col); if (b) return b; b = document.createElement('canvas'); b.width = 56; b.height = 80; const x = b.getContext('2d'); x.translate(28, 40); x.scale(.7, 1); const g = x.createRadialGradient(0, 0, 0, 0, 0, 40); g.addColorStop(0, 'rgba(255,240,180,.9)'); g.addColorStop(.4, col); g.addColorStop(1, 'rgba(255,60,0,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 40, 0, TAU); x.fill(); FLB.set(col, b); return b; }
function emoBmp(ch) { let b = EMO.get(ch); if (!b) { b = document.createElement('canvas'); b.width = b.height = 72; const g = b.getContext('2d'); g.font = '54px "Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 36, 40); EMO.set(ch, b); } return b; }

// ---------- formas ----------
function heart(c, s) { c.beginPath(); c.moveTo(0, s * .35); c.bezierCurveTo(-s, -s * .2, -s * .55, -s * .95, 0, -s * .42); c.bezierCurveTo(s * .55, -s * .95, s, -s * .2, 0, s * .35); c.fill(); }
function star4(c, s) { c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(0, 0, s, 0); c.quadraticCurveTo(0, 0, 0, s); c.quadraticCurveTo(0, 0, -s, 0); c.quadraticCurveTo(0, 0, 0, -s); c.fill(); }
function leaf(c, s) { c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s * .9, -s * .2, 0, s); c.quadraticCurveTo(-s * .9, -s * .2, 0, -s); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -s); c.lineTo(0, s); c.stroke(); }
function wings(c, s, t, fs) {
  const f = .35 + .65 * Math.abs(Math.sin(t * fs));
  for (const d of [-1, 1]) { c.save(); c.scale(d * f, 1); c.beginPath(); c.ellipse(s * .55, -s * .25, s * .55, s * .75, -.5, 0, TAU); c.fill(); c.beginPath(); c.ellipse(s * .42, s * .4, s * .34, s * .46, .5, 0, TAU); c.fill(); c.restore(); }
  c.fillStyle = '#10142B'; c.beginPath(); c.ellipse(0, 0, s * .07, s * .55, 0, 0, TAU); c.fill();
}
function lips(c, s) { c.fillStyle = '#E11D48'; c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(-s * .5, -s * .7, 0, -s * .25); c.quadraticCurveTo(s * .5, -s * .7, s, 0); c.quadraticCurveTo(0, s * .9, -s, 0); c.fill(); c.strokeStyle = '#9F1239'; c.lineWidth = Math.max(1, s * .12); c.beginPath(); c.moveTo(-s * .85, 0); c.quadraticCurveTo(0, s * .25, s * .85, 0); c.stroke(); }
function flake(c, s) { c.strokeStyle = c.fillStyle; c.lineWidth = Math.max(1, s * .22); c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; c.moveTo(Math.cos(a) * s, Math.sin(a) * s); c.lineTo(-Math.cos(a) * s, -Math.sin(a) * s); } c.stroke(); }
function draw(p) {
  const k = p.age / p.life, a = Math.max(0, Math.min(1, k < .12 ? k / .12 : k > 1 - p.fade ? (1 - k) / p.fade : 1)) * (p.al ?? 1);
  if (a <= 0.01) return; const c = cx; c.save(); c.globalAlpha = a; c.translate(p.x, p.y); if (p.rot) c.rotate(p.rot); c.fillStyle = p.col;
  const s = p.s * (1 + p.grow * k);
  if (p.gl && !degraded && P.length < 160) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * .22; c.beginPath(); c.arc(0, 0, s * 2.6, 0, TAU); c.fill(); c.restore(); }
  switch (p.sh) {
    case 'rect': c.scale(1, Math.abs(Math.cos(p.age * 7 + p.ph)) * .9 + .1); c.beginPath(); c.ellipse(0, 0, s / 2, s / 3, 0, 0, TAU); c.fill(); break;
    case 'ribbon': c.strokeStyle = p.col; c.lineWidth = s * .35; c.lineCap = 'round'; c.beginPath(); c.moveTo(-s, 0); c.bezierCurveTo(-s * .4, -s * Math.sin(p.age * 9 + p.ph), s * .4, s * Math.sin(p.age * 9 + p.ph), s, 0); c.stroke(); break;
    case 'heart': heart(c, s); break;
    case 'star': star4(c, s * (.6 + .4 * Math.sin(p.age * 6 + p.ph))); break;
    case 'leaf': leaf(c, s); break;
    case 'wing': wings(c, s, p.age, p.fs); break;
    case 'bubble': c.strokeStyle = p.col; c.lineWidth = 1.6; c.beginPath(); c.ellipse(0, 0, s * (1 + .08 * Math.sin(p.age * 9)), s * (1 - .08 * Math.sin(p.age * 9)), 0, 0, TAU); c.stroke(); c.globalAlpha = a * .18; c.fill(); c.globalAlpha = a * .85; c.fillStyle = '#fff'; c.beginPath(); c.arc(-s * .35, -s * .35, s * .2, 0, TAU); c.fill(); break;
    case 'ember': c.globalCompositeOperation = 'lighter'; c.beginPath(); c.arc(0, 0, s * (1 - k * .6), 0, TAU); c.fill(); break;
    case 'flame': { c.globalCompositeOperation = 'lighter'; const r = s * (1 - k * .5), b = flameBmp(p.col); c.drawImage(b, -r * .7, -r, r * 1.4, r * 2); break; }
    case 'spark': c.globalCompositeOperation = 'lighter'; c.strokeStyle = p.col; c.lineWidth = p.lw || 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-p.vx * .045, -p.vy * .045); c.lineTo(0, 0); c.stroke(); break;
    case 'streak': c.strokeStyle = p.col; c.lineWidth = p.lw || 1.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-p.vx * .03, -p.vy * .03); c.lineTo(0, 0); c.stroke(); break;
    case 'ring': c.globalCompositeOperation = 'lighter'; c.strokeStyle = p.col; c.lineWidth = (p.lw || 3) * (1 - k) + 1; c.beginPath(); c.arc(0, 0, s * (.1 + k * 1.2), 0, TAU); c.stroke(); break;
    case 'splash': c.strokeStyle = p.col; c.lineWidth = 1.6; c.beginPath(); c.ellipse(0, 0, s * (.2 + k), s * (.2 + k) * .35, 0, 0, TAU); c.stroke(); break;
    case 'sring': c.strokeStyle = p.col; c.lineWidth = Math.max(1.5, s * .32 * (1 - k * .6)); c.beginPath(); c.ellipse(0, 0, s, s * .55, 0, 0, TAU); c.stroke(); break;
    case 'note': case 'txt': c.font = `900 ${s}px system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (p.stroke) { c.lineWidth = s * .16; c.strokeStyle = p.stroke; c.lineJoin = 'round'; c.strokeText(p.ch, 0, 0); } c.fillText(p.ch, 0, 0); break;
    case 'emo': { const sc = p.sq ? 1 + .12 * Math.sin(p.age * 14) : 1; c.scale(sc, 2 - sc); c.drawImage(emoBmp(p.ch), -s, -s, s * 2, s * 2); break; }
    case 'smoke': c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill(); break;
    case 'drop': c.beginPath(); c.moveTo(0, -s * 1.5); c.quadraticCurveTo(s * 1.1, s * .3, 0, s); c.quadraticCurveTo(-s * 1.1, s * .3, 0, -s * 1.5); c.fill(); c.globalAlpha = a * .7; c.fillStyle = '#fff'; c.beginPath(); c.arc(-s * .3, 0, s * .25, 0, TAU); c.fill(); break;
    case 'flake': flake(c, s); break;
    case 'coin': { const sx = Math.cos(p.age * (p.spin || 9) + p.ph); c.scale(Math.max(.12, Math.abs(sx)), 1); c.fillStyle = sx > 0 ? '#FFC93C' : '#E0A100'; c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill(); c.strokeStyle = '#B07A00'; c.lineWidth = s * .16; c.stroke(); if (sx > 0) { c.fillStyle = '#B07A00'; c.font = `900 ${s * 1.2}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 0, s * .08); } break; }
    case 'bill': { c.scale(1, Math.abs(Math.cos(p.age * 3 + p.ph)) * .7 + .3); c.fillStyle = '#4ADE80'; c.beginPath(); c.ellipse(0, 0, s, s * .5, 0, 0, TAU); c.fill(); c.fillStyle = '#166534'; c.beginPath(); c.arc(0, 0, s * .28, 0, TAU); c.fill(); break; }
    case 'lips': lips(c, s); break;
    case 'bolt': c.globalCompositeOperation = 'lighter'; c.strokeStyle = p.col; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, -s); c.lineTo(-s * .3, 0); c.lineTo(s * .25, 0); c.lineTo(-s * .1, s); c.stroke(); break;
    default: c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill();
  }
  c.restore();
}
function step(p, dt) {
  p.age += dt; p.vx += p.ax * dt; p.vy += p.ay * dt; if (p.drag) { const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= d; }
  p.x += p.vx * dt + (p.sway ? Math.sin(p.age * p.sf + p.ph) * p.sway * dt : 0); p.y += p.vy * dt; p.rot += p.vr * dt;
  if (p.bnc && p.y > H - 26 && p.vy > 0) { p.y = H - 26; p.vy *= -p.bnc; p.vx *= .7; p.vr *= .6; if (p.onLand) p.onLand(p); }
  if (p.age >= p.life && p.pop) p.pop(p);
  return p.age < p.life;
}

// ---------- cámara: cada efecto mueve la pantalla A SU MANERA (Web Animations sobre el chat; se omite con «Reducir movimiento») ----------
const conv = () => document.getElementById('conv') || document.querySelector('main');
function anim(kf, ms, ease = 'ease-out') { const el = conv(); if (!el?.animate || reduced()) return; try { el.animate(kf, { duration: ms, easing: ease, composite: 'replace' }); } catch {} }
const jit = (amp, nk, rot = 0) => { const k = []; for (let i = 0; i <= nk; i++) { const d = 1 - i / nk; k.push({ transform: i === nk ? 'none' : `translate(${(R(-1, 1) * amp * d).toFixed(1)}px,${(R(-1, 1) * amp * d * .7).toFixed(1)}px) rotate(${(R(-1, 1) * rot * d).toFixed(2)}deg)` }); } return k; };
const CAM = {
  punch: (z = .05) => anim([{ transform: 'scale(1)' }, { transform: `scale(${1 + z})`, offset: .16 }, { transform: 'scale(.99)', offset: .45 }, { transform: 'scale(1)' }], 520, 'cubic-bezier(.2,.8,.3,1)'),
  quake: (a = 14) => anim(jit(a, 16, a * .06), 760),
  beat: () => anim([{ transform: 'scale(1)' }, { transform: 'scale(1.035)', offset: .14 }, { transform: 'scale(.995)', offset: .3 }, { transform: 'scale(1.025)', offset: .44 }, { transform: 'scale(1)' }], 760),
  heat: () => anim([{ transform: 'none' }, { transform: 'skewX(1.2deg) scaleY(1.012)', offset: .25 }, { transform: 'skewX(-1deg) scaleY(.995)', offset: .5 }, { transform: 'skewX(.8deg)', offset: .75 }, { transform: 'none' }], 1300, 'ease-in-out'),
  sway: () => anim([{ transform: 'none' }, { transform: 'translate(8px,-3px) rotate(.6deg)', offset: .35 }, { transform: 'translate(-6px,2px) rotate(-.5deg)', offset: .7 }, { transform: 'none' }], 2800, 'ease-in-out'),
  wind: () => anim([{ transform: 'none' }, { transform: 'translateX(-16px) rotate(-1.4deg) skewX(2deg)', offset: .3 }, { transform: 'translateX(5px) rotate(.4deg)', offset: .65 }, { transform: 'none' }], 1200, 'cubic-bezier(.3,.6,.3,1)'),
  slowzoom: () => anim([{ transform: 'scale(1)' }, { transform: 'scale(.965)', offset: .45 }, { transform: 'scale(1)' }], 2600, 'ease-in-out'),
  jelly: () => anim([{ transform: 'none' }, { transform: 'scale(1.035,.965)', offset: .2 }, { transform: 'scale(.975,1.025)', offset: .42 }, { transform: 'scale(1.012,.988)', offset: .64 }, { transform: 'none' }], 900),
  bounce: () => anim([{ transform: 'none' }, { transform: 'translateY(-8px) scale(1.01)', offset: .35 }, { transform: 'none' }], 260),
  shiver: () => anim(jit(2.2, 22), 1000, 'linear'),
  dizzy: () => anim([{ transform: 'none' }, { transform: 'rotate(1.8deg) translateX(6px)', offset: .3 }, { transform: 'rotate(-1.5deg) translateX(-5px)', offset: .65 }, { transform: 'none' }], 2800, 'ease-in-out'),
  clink: () => anim([{ transform: 'none' }, { transform: 'rotate(-2.6deg)', offset: .3 }, { transform: 'rotate(2.2deg)', offset: .62 }, { transform: 'none' }], 620, 'cubic-bezier(.3,.7,.3,1.3)'),
  sink: () => anim([{ transform: 'none' }, { transform: 'translateY(12px) scale(.985)', offset: .55 }, { transform: 'none' }], 3000, 'ease-in-out'),
  hop: () => anim([{ transform: 'none' }, { transform: 'translateY(-5px)', offset: .4 }, { transform: 'none' }], 200),
  laugh: () => anim([0, 1, 2, 3, 4, 5, 6].map(i => ({ transform: i === 6 ? 'none' : `translateY(${(i % 2 ? -9 + i : 0)}px) rotate(${i % 2 ? (i % 4 === 1 ? -1 : 1) : 0}deg)` })), 900, 'linear'),
  squashpop: () => anim([{ transform: 'none' }, { transform: 'scale(1.05,.9)', offset: .25 }, { transform: 'scale(.95,1.08)', offset: .5 }, { transform: 'scale(1.02,.98)', offset: .75 }, { transform: 'none' }], 700),
  zoomin: () => anim([{ transform: 'scale(1)' }, { transform: 'scale(1.07)', offset: .6 }, { transform: 'scale(1)' }], 1600, 'ease-in-out'),
  breathe: () => anim([{ transform: 'scale(1)' }, { transform: 'scale(.985)', offset: .25 }, { transform: 'scale(1)', offset: .5 }, { transform: 'scale(.985)', offset: .75 }, { transform: 'scale(1)' }], 3400, 'ease-in-out'),
  tada: () => anim([{ transform: 'none' }, { transform: 'scale(.97) rotate(-1.5deg)', offset: .15 }, { transform: 'scale(1.04) rotate(1.5deg)', offset: .35 }, { transform: 'scale(1.04) rotate(-1.2deg)', offset: .55 }, { transform: 'scale(1.02) rotate(.6deg)', offset: .75 }, { transform: 'none' }], 820),
  lift: () => anim([{ transform: 'none' }, { transform: 'translateY(-10px) scale(1.012)', offset: .18 }, { transform: 'translateY(3px)', offset: .55 }, { transform: 'none' }], 640, 'cubic-bezier(.2,.8,.3,1)'),
  strobe: () => anim([{ filter: 'none' }, { filter: 'brightness(1.9) contrast(1.2)', offset: .08 }, { filter: 'brightness(.75) saturate(.6)', offset: .3 }, { filter: 'brightness(1.4)', offset: .42 }, { filter: 'none' }], 520, 'linear'),
  glitch: () => anim([0, 1, 2, 3, 4, 5].map(i => ({ transform: i === 5 ? 'none' : `translateX(${(i % 2 ? 1 : -1) * (6 - i)}px) skewX(${(i % 2 ? -1 : 1) * 3}deg)`, filter: i === 5 ? 'none' : `hue-rotate(${i * 60}deg) saturate(1.6)` })), 420, 'steps(6)'),
  tremble: () => anim(jit(3.2, 30, .6), 1500, 'linear'),
};
// overlay de color de pantalla completa
const fillA = (c, css) => { c.fillStyle = css; c.fillRect(0, 0, W, H); };
function radial(c, x, y, r0, r1, a, b) { const g = c.createRadialGradient(x, y, r0, x, y, r1); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H); }

// ---------- efectos ----------
// cams: [[segundo, comportamiento, arg]] · slow: escala de tiempo de las partículas (cámara lenta)
const FX = {
  confetti: { cams: [[0, 'tada']], init() { for (const [x, d] of [[0, 1], [W, -1]]) for (let i = 0; i < n(40); i++) { const a = R(-1.35, -.75); mk({ x, y: H * .92, vx: Math.cos(a) * R(300, 760) * d, vy: Math.sin(a) * R(520, 1000), ay: 760, drag: .9, sh: i % 4 ? 'rect' : 'ribbon', s: R(7, 13), col: pick(PAL.confetti), rot: R(0, TAU), vr: R(-9, 9), life: R(2.2, 3.2) }); } }, tick(dt, t) { if (t < 1.4 && Math.random() < dt * 36) mk({ x: R(0, W), y: -10, vy: R(80, 180), ay: 120, sh: 'rect', s: R(7, 12), col: pick(PAL.confetti), rot: R(0, TAU), vr: R(-7, 7), sway: R(20, 60), sf: R(2, 4), life: R(2.4, 3.2) }); } },
  fireworks: { cams: [[.55, 'lift'], [1.15, 'lift'], [1.8, 'lift'], [2.4, 'lift']], init(f) { f.sched = [0, .6, 1.25, 1.9, 2.5].map(t => ({ t, x: R(W * .18, W * .82), y: R(H * .16, H * .45), col: pick(PAL.neon.concat(PAL.confetti)), up: 0 })); },
    tick(dt, t, f) { for (const s of f.sched) { if (!s.up && t >= s.t - .5) { s.up = 1; mk({ x: s.x + R(-20, 20), y: H + 8, vx: 0, vy: -(H + 8 - s.y) / .5, sh: 'spark', col: '#FFE9A8', life: .5, fade: .1, lw: 2.4 }); } if (!s.done && t >= s.t) { s.done = 1; f.fl = 1; const col2 = pick(PAL.confetti); for (let i = 0; i < n(30); i++) { const a = (i / 30) * TAU + R(-.05, .05), v = R(120, 290); mk({ x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 120, drag: 1.1, sh: 'spark', gl: 1, col: i % 3 ? s.col : col2, life: R(1, 1.7), lw: 2.6, fade: .6, pop: i % 6 ? null : p => mk({ x: p.x, y: p.y, sh: 'star', s: 4, col: '#fff', life: .4 }) }); } mk({ x: s.x, y: s.y, sh: 'ring', s: 90, col: s.col, life: .5, fade: .6 }); } } f.fl = Math.max(0, (f.fl || 0) - dt * 3); },
    draw(c, t, f) { fillA(c, `rgba(8,10,40,${(env(t, f.dur, .4, .8) * .45).toFixed(3)})`); if (f.fl > 0) fillA(c, `rgba(255,240,220,${(f.fl * .18).toFixed(3)})`); } },
  hearts: { cams: [[0, 'beat'], [.8, 'beat']], init() { for (let i = 0; i < n(22); i++) mk({ x: R(0, W), y: H + R(10, H * .4), vy: -R(100, 220), sh: 'heart', s: R(10, 26), col: pick(PAL.hearts), sway: R(20, 50), sf: R(1.5, 3), rot: R(-.4, .4), life: R(2.6, 3.4), fade: .25 }); mk({ x: W / 2, y: H * .42, sh: 'heart', s: 70, col: '#FF2E7A', life: .7, fade: .6, grow: .8 }); },
    tick(dt, t, f) { if (!f.b2 && t > .8) { f.b2 = 1; mk({ x: W / 2, y: H * .42, sh: 'heart', s: 80, col: '#FF4D6D', life: .7, fade: .6, grow: .9 }); for (let i = 0; i < n(14); i++) { const a = R(0, TAU), v = R(160, 420); mk({ x: W / 2, y: H * .42, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 2, sh: 'heart', s: R(6, 12), col: pick(PAL.hearts), life: R(.8, 1.3) }); } } },
    draw(c, t, f) { const p = Math.pow(Math.max(0, Math.sin(t * Math.PI / .8)), 6); radial(c, W / 2, H * .42, 0, Math.max(W, H) * .8, 'rgba(255,77,109,0)', `rgba(255,77,140,${(env(t, f.dur) * (.12 + p * .2)).toFixed(3)})`); } },
  fire: { cams: [[0, 'heat'], [1.3, 'heat']], tick(dt, t) { if (t < 2.2) { for (let i = 0; i < n(2); i++) if (Math.random() < dt * 24) mk({ x: R(0, W), y: H + 20, vy: -R(120, 260), vx: R(-20, 20), sh: 'flame', s: R(30, 56), col: pick(['rgba(255,120,0,.7)', 'rgba(255,70,0,.7)', 'rgba(255,170,0,.6)']), sway: R(20, 50), sf: R(3, 6), life: R(.7, 1.2), fade: .5 }); for (let i = 0; i < n(2); i++) if (Math.random() < dt * 30) mk({ x: R(0, W), y: H + 6, vy: -R(200, 460), vx: R(-40, 40), ay: -80, sh: 'ember', gl: 1, s: R(2, 5), col: pick(PAL.fire), sway: R(30, 70), sf: R(4, 8), life: R(1, 2), fade: .5 }); } },
    draw(c, t, f) { const a = env(t, f.dur, .3, 1) * .7, g = c.createLinearGradient(0, H, 0, H * .35); g.addColorStop(0, `rgba(255,80,0,${a})`); g.addColorStop(.5, `rgba(255,140,0,${a * .35})`); g.addColorStop(1, 'rgba(255,200,0,0)'); c.fillStyle = g; c.fillRect(0, H * .35, W, H * .65); } },
  lightning: { cams: [[0, 'strobe'], [.08, 'quake', 12], [.62, 'strobe'], [.7, 'quake', 18], [1.3, 'quake', 8]], init(f) { f.fl = [0, .1, .62, .7, 1.3].map(t => ({ t, x: R(W * .15, W * .85) })); },
    draw(c, t, f) { fillA(c, `rgba(10,14,40,${(env(t, f.dur, .15, .5) * .5).toFixed(3)})`); for (const b of f.fl) { const e = t - b.t; if (e < 0 || e > .25) continue; const a = 1 - e / .25; fillA(c, `rgba(235,242,255,${(a * .55).toFixed(3)})`);
      if (!b.pts) { b.pts = [[b.x, 0]]; let x = b.x, y = 0; while (y < H * R(.55, .9)) { x += R(-46, 46); y += R(26, 64); b.pts.push([x, y]); } }
      c.save(); c.globalAlpha = a; c.lineJoin = 'round'; c.lineCap = 'round'; c.globalCompositeOperation = 'lighter'; for (const [w, col] of [[14, 'rgba(120,160,255,.35)'], [3.5, '#fff']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); b.pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.stroke(); } c.restore(); } } },
  butterflies: { cams: [[0, 'sway']], slow: t => .75, init() { for (let i = 0; i < n(12); i++) mk({ x: R(0, W), y: H + R(10, 90), vy: -R(70, 150), sh: 'wing', s: R(14, 30), col: i % 4 ? PAL.butterfly[i % 2] : pick(PAL.butterfly), fs: R(9, 14), sway: R(40, 110), sf: R(1.2, 2.6), life: R(3.4, 4.4), fade: .25 }); for (let i = 0; i < n(16); i++) mk({ x: R(0, W), y: R(0, H), sh: 'circ', s: R(1, 2.5), col: '#FFF3B0', sway: R(10, 30), sf: 2, vy: -R(5, 20), life: R(2, 4), gl: 1 }); },
    draw(c, t, f) { radial(c, W / 2, H / 2, Math.min(W, H) * .3, Math.max(W, H) * .8, 'rgba(120,180,255,0)', `rgba(60,120,255,${(env(t, f.dur) * .16).toFixed(3)})`); } },
  leaves: { cams: [[0, 'wind'], [1.2, 'wind']], tick(dt, t) { if (t < 2.4 && Math.random() < dt * (t < .5 ? 60 : 22)) mk({ x: -20, y: R(0, H * .9), vx: R(420, 820), vy: R(-60, 80), sh: 'leaf', s: R(9, 20), col: pick(PAL.leaves), rot: R(0, TAU), vr: R(-8, 8), sway: R(40, 90), sf: R(2, 4), life: R(1.2, 2), fade: .2 }); },
    draw(c, t, f) { c.save(); c.strokeStyle = `rgba(255,255,255,${(env(t, f.dur) * .35).toFixed(3)})`; c.lineWidth = 2; c.lineCap = 'round'; for (let i = 0; i < 5; i++) { const y = H * (.15 + i * .17) + Math.sin(t * 3 + i) * 12, x0 = ((t * 900 + i * 260) % (W + 400)) - 200; c.beginPath(); c.moveTo(x0, y); c.quadraticCurveTo(x0 + 70, y - 14, x0 + 160, y); c.stroke(); } c.restore(); } },
  shake: { cams: [[0, 'quake', 22], [.75, 'quake', 14]], init() { for (let i = 0; i < 3; i++) mk({ x: W / 2, y: H / 2, sh: 'ring', s: Math.min(W, H) * .6, col: '#fff', life: .7 + i * .12, fade: .5, al: .7 }); }, tick(dt, t) { if (t < 1.5 && Math.random() < dt * 40) mk({ x: R(0, W), y: -10, vy: R(200, 420), ay: 900, sh: 'rect', s: R(4, 10), col: pick(['#94A3B8', '#64748B', '#CBD5E1', '#78716C']), rot: R(0, TAU), vr: R(-8, 8), life: R(1, 1.6), bnc: .35 }); if (t < 1.4 && Math.random() < dt * 10) mk({ x: R(0, W), y: H - 20, vy: -R(20, 60), sh: 'smoke', s: R(20, 40), grow: 1.5, col: '#D6D3D1', al: .35, life: R(1, 1.6), fade: .6 }); },
    draw(c, t, f) { if (!f.cr) { f.cr = [0, 1, 2].map(() => { let x = R(W * .1, W * .9), y = R(H * .2, H * .8); const p = [[x, y]]; for (let i = 0; i < 6; i++) { x += R(-40, 40); y += R(-40, 40); p.push([x, y]); } return p; }); } c.save(); c.strokeStyle = `rgba(30,30,30,${(env(t, f.dur, .1, .5) * .45).toFixed(3)})`; c.lineWidth = 2; for (const p of f.cr) { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); } c.restore(); } },
  stars: { cams: [[0, 'slowzoom']], slow: t => (t < .3 ? 1 : t < 2.2 ? .35 : 1), init() { for (let i = 0; i < n(30); i++) mk({ x: R(0, W), y: R(0, H), sh: 'star', s: R(6, 17), col: pick(PAL.star), life: R(1.6, 3), ph: R(0, TAU), fade: .4, rot: R(0, .6), gl: 1 }); },
    tick(dt, t, f) { if (t < 2.4 && Math.random() < dt * 1.6) { const x = R(W * .3, W), y = R(0, H * .3); for (let i = 0; i < 1; i++) mk({ x, y, vx: -R(500, 700), vy: R(250, 350), sh: 'spark', gl: 1, col: '#FFF3B0', life: .9, lw: 3 }); } },
    draw(c, t, f) { fillA(c, `rgba(12,16,50,${(env(t, f.dur, .4, .8) * .38).toFixed(3)})`); } },
  bubbles: { cams: [[0, 'jelly'], [1.4, 'jelly']], init() { for (let i = 0; i < n(26); i++) mk({ x: R(0, W), y: H + R(10, H * .5), vy: -R(80, 200), sh: 'bubble', s: R(7, 26), col: pick(['#9ADBFF', '#C9F6FF', '#B9A7FF', '#FFC3DA']), sway: R(14, 40), sf: R(1.5, 3), life: R(1.8, 3.2), fade: .05, pop: p => { mk({ x: p.x, y: p.y, sh: 'ring', s: p.s * 1.6, col: '#E0F6FF', life: .3, lw: 2 }); for (let i = 0; i < 4; i++) { const a = R(0, TAU); mk({ x: p.x, y: p.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, drag: 4, sh: 'circ', s: 1.6, col: '#fff', life: .3 }); } } }); },
    draw(c, t, f) { const r = (t * 380) % (Math.max(W, H)); c.save(); c.strokeStyle = `rgba(150,220,255,${(env(t, f.dur) * .3).toFixed(3)})`; c.lineWidth = 3; for (const k of [0, .33, .66]) { c.beginPath(); c.arc(W / 2, H * .55, (r + k * Math.max(W, H)) % Math.max(W, H), 0, TAU); c.stroke(); } c.restore(); } },
  notes: { cams: [[0, 'bounce'], [.43, 'bounce'], [.86, 'bounce'], [1.29, 'bounce'], [1.72, 'bounce'], [2.15, 'bounce']], tick(dt, t, f) { const b = Math.floor(t / .43); if (b !== f.lb && t < 2.6) { f.lb = b; for (let i = 0; i < n(5); i++) mk({ x: R(0, W), y: H + 10, vx: R(-40, 40), vy: -R(380, 620), ay: 560, sh: 'note', ch: pick(['♪', '♫', '♩', '♬']), s: R(24, 44), col: pick(PAL.confetti), stroke: '#fff', rot: R(-.4, .4), vr: R(-2, 2), life: R(1.6, 2.2), fade: .3 }); } },
    draw(c, t, f) { const ph = (t % .43) / .43, a = env(t, f.dur) * (1 - ph) * .18; radial(c, W / 2, H, 0, H, `rgba(255,77,109,${a.toFixed(3)})`, 'rgba(255,77,109,0)'); } },
  neon: { cams: [[0, 'glitch'], [.9, 'glitch'], [1.6, 'glitch']], init() { for (let i = 0; i < 4; i++) mk({ x: W / 2, y: H / 2, sh: 'ring', s: Math.max(W, H) * .55, col: PAL.neon[i % 5], life: 1.2 + i * .18, fade: .5, al: .9 }); },
    draw(c, t, f) { const a = env(t, f.dur, .1, .6); const hue = (t * 260) % 360; fillA(c, `hsla(${hue},100%,55%,${(a * .14).toFixed(3)})`); c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = `rgba(0,240,255,${(a * .3).toFixed(3)})`; c.lineWidth = 1; for (let i = 0; i < 14; i++) { const y = H * (i / 14) + (t * 90) % (H / 14); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } if (Math.random() < .35) for (let i = 0; i < 3; i++) { c.fillStyle = `${pick(PAL.neon)}55`; c.fillRect(R(-40, 40), R(0, H), W, R(4, 16)); } c.restore(); } },
  snow: { cams: [[0, 'shiver']], slow: () => .8, init() { for (let i = 0; i < n(30); i++) mk({ x: R(0, W), y: R(-H * .5, -10), vy: R(50, 120), sh: i % 3 ? 'circ' : 'flake', s: R(2, 6), col: '#fff', sway: R(10, 30), sf: R(1, 2.4), rot: R(0, 3), vr: R(-1, 1), life: R(3.4, 4.4), fade: .25 }); }, tick(dt, t) { if (t < 2 && Math.random() < dt * 14) mk({ x: R(0, W), y: -8, vy: R(50, 120), sh: 'flake', s: R(3, 7), col: '#fff', sway: R(10, 30), sf: R(1, 2.4), vr: R(-1, 1), life: R(3, 4) }); },
    draw(c, t, f) { const a = env(t, f.dur, 1.2, 1); radial(c, W / 2, H / 2, Math.min(W, H) * .32, Math.max(W, H) * .7, 'rgba(220,240,255,0)', `rgba(220,240,255,${(a * .55).toFixed(3)})`); fillA(c, `rgba(170,210,255,${(a * .1).toFixed(3)})`); } },
  smoke: { cams: [[0, 'dizzy']], tick(dt, t) { if (t < 2.4 && Math.random() < dt * 18) { const x = pick([W * .15, W * .5, W * .85]) + R(-40, 40); mk({ x, y: H + 10, vx: R(-20, 20), vy: -R(70, 150), sh: 'smoke', s: R(26, 52), grow: R(1.8, 3.2), col: pick(PAL.smoke), al: .3, sway: R(20, 50), sf: R(.8, 1.8), life: R(2.4, 3.2), fade: .6 }); } if (t < 2.2 && Math.random() < dt * 3.2) mk({ x: R(W * .2, W * .8), y: H * .75, vy: -R(60, 110), sh: 'sring', s: 14, grow: 2.4, col: 'rgba(240,240,245,.85)', sway: 20, sf: 1.4, life: 2.2, fade: .5 }); },
    draw(c, t, f) { fillA(c, `rgba(200,205,215,${(env(t, f.dur, .6, 1) * .2).toFixed(3)})`); } },
  cheers: { cams: [[.05, 'clink'], [.7, 'clink']], init() { mk({ x: W / 2, y: H * .42, sh: 'star', s: 50, col: '#FFFFFF', life: .5, fade: .6 }); mk({ x: W / 2, y: H * .42, sh: 'ring', s: 120, col: '#FFD93D', life: .5, fade: .6 }); },
    tick(dt, t) { if (t < 1.8) for (let i = 0; i < n(2); i++) if (Math.random() < dt * 30) { const a = -Math.PI / 2 + R(-.45, .45), v = R(380, 720); mk({ x: W / 2 + R(-20, 20), y: H * .55, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 980, sh: i % 2 ? 'bubble' : 'circ', s: R(3, 8), col: i % 2 ? '#FFF7D6' : pick(['#FFC93C', '#FFE08A', '#FFFFFF']), life: R(1.1, 1.6) }); } if (t > .6 && t < .75 && Math.random() < dt * 60) mk({ x: W / 2 + R(-60, 60), y: H * .42 + R(-40, 40), sh: 'star', s: R(8, 16), col: '#fff', life: .5 }); },
    draw(c, t, f) { radial(c, W / 2, H * .55, 0, Math.max(W, H) * .7, `rgba(255,200,60,${(env(t, f.dur) * .22).toFixed(3)})`, 'rgba(255,200,60,0)'); } },
  sob: { cams: [[0, 'sink']], tick(dt, t) { if (t < 2.4) for (let i = 0; i < n(2); i++) if (Math.random() < dt * 26) mk({ x: R(0, W), y: -12, vy: R(220, 420), ay: 340, sh: 'drop', s: R(4, 8), col: pick(PAL.water), life: 2.4, fade: .1, bnc: .25, onLand: p => { if (!p.sp) { p.sp = 1; mk({ x: p.x, y: H - 26, sh: 'splash', s: 14, col: '#BAE6FD', life: .4 }); } } }); },
    draw(c, t, f) { const a = env(t, f.dur, .5, 1); fillA(c, `rgba(40,50,80,${(a * .26).toFixed(3)})`); const lv = H * (1 - Math.min(.2, t * .085) * a); c.fillStyle = `rgba(56,189,248,${(a * .4).toFixed(3)})`; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 16) c.lineTo(x, lv + Math.sin(x / 40 + t * 5) * 8); c.lineTo(W, H); c.fill(); } },
  coins: { cams: [[.45, 'hop'], [.75, 'hop'], [1.05, 'hop']], init() { for (let i = 0; i < n(26); i++) mk({ x: R(10, W - 10), y: R(-H * .6, -20), vy: R(200, 420), ay: 1300, sh: 'coin', s: R(9, 15), spin: R(6, 14), life: R(2.4, 3), bnc: .45, fade: .2 }); for (let i = 0; i < n(6); i++) mk({ x: R(0, W), y: R(-H * .3, -20), vy: R(60, 120), sh: 'bill', s: R(14, 20), sway: R(30, 60), sf: R(1, 2), rot: R(-.5, .5), vr: R(-1, 1), life: R(2.6, 3) }); },
    draw(c, t, f) { const a = env(t, f.dur) * (t < .5 ? 1 : .5); radial(c, W / 2, H, 0, H * .9, `rgba(255,200,40,${(a * .28).toFixed(3)})`, 'rgba(255,200,40,0)'); } },
  laugh: { cams: [[.05, 'laugh'], [1.1, 'laugh']], tick(dt, t, f) { if (t < 1.9 && Math.random() < dt * 9) mk({ x: R(20, W - 20), y: H + 20, vx: R(-60, 60), vy: -R(500, 760), ay: 900, sh: 'emo', ch: pick(['😂', '🤣', '😆', '😹']), sq: 1, s: R(16, 30), rot: R(-.4, .4), vr: R(-3, 3), life: R(1.4, 1.8), fade: .2 }); const k = Math.floor(t / .22); if (k !== f.lk && t < 1.6) { f.lk = k; mk({ x: R(W * .15, W * .85), y: R(H * .2, H * .7), vy: -40, sh: 'txt', ch: pick(['JA', 'JAJA', 'JE', 'JAJAJA']), s: R(20, 34), col: pick(['#FFD93D', '#FF4D6D', '#2DD4BF']), stroke: '#14110F', rot: R(-.3, .3), life: .6, fade: .4, grow: .4 }); } } },
  mindblown: { cams: [[0, 'squashpop'], [.35, 'quake', 16]], init(f) { f.t0 = .35; }, tick(dt, t, f) { if (!f.b && t >= f.t0) { f.b = 1; f.fl = 1; const x = W / 2, y = H * .42; mk({ x, y, sh: 'ring', s: Math.hypot(W, H) * .6, col: '#FFFFFF', life: .6, lw: 18 }); for (let i = 0; i < n(36); i++) { const a = R(0, TAU), v = R(260, 900); mk({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.6, ay: 300, sh: i % 3 ? 'spark' : 'star', gl: 1, s: R(5, 10), col: pick(PAL.neon.concat(PAL.confetti)), life: R(.7, 1.3), lw: 3 }); } for (let i = 0; i < n(10); i++) { const a = R(0, TAU), v = R(60, 200); mk({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.4, sh: 'smoke', s: R(24, 44), grow: 1.6, col: pick(['#FDE68A', '#FCA5A5', '#E9D5FF']), al: .45, life: R(1.2, 1.8), fade: .7 }); } } f.fl = Math.max(0, (f.fl || 0) - dt * 2.6); },
    draw(c, t, f) { if (t < f.t0) { const k = t / f.t0; radial(c, W / 2, H * .42, 0, Math.max(W, H) * (1 - k * .6), 'rgba(0,0,0,0)', `rgba(20,10,40,${(k * .5).toFixed(3)})`); } if (f.fl > 0) fillA(c, `rgba(255,250,235,${(f.fl * .6).toFixed(3)})`); } },
  kiss: { cams: [[0, 'zoomin']], tick(dt, t) { if (t < 1.6 && Math.random() < dt * 8) { const e = Math.random() < .5 ? 'emo' : 'lips', x = R(0, W), y = R(H * .3, H); mk({ x, y, vx: (W / 2 - x) * .9, vy: (H * .42 - y) * .9, drag: .9, sh: e, ch: '💋', s: R(12, 20), grow: 1.6, rot: R(-.3, .3), life: 1.1, fade: .3, pop: p => { for (let i = 0; i < 5; i++) { const a = R(0, TAU); mk({ x: p.x, y: p.y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, drag: 2.4, sh: 'heart', s: 7, col: pick(PAL.hearts), life: .7 }); } } }); } },
    draw(c, t, f) { radial(c, W / 2, H * .42, Math.min(W, H) * .2, Math.max(W, H) * .75, 'rgba(255,120,170,0)', `rgba(255,90,150,${(env(t, f.dur) * .3).toFixed(3)})`); } },
  sleep: { cams: [[0, 'breathe']], slow: () => .7, tick(dt, t, f) { const k = Math.floor(t / .55); if (k !== f.lk && t < 2.8) { f.lk = k; mk({ x: W * R(.35, .65), y: H * .7, vx: R(10, 40), vy: -R(70, 110), sh: 'txt', ch: pick(['Z', 'z', 'Z']), s: R(22, 46), col: '#C7D2FE', stroke: '#312E81', sway: 30, sf: 2, rot: R(-.3, .3), grow: .8, life: 2.2, fade: .5 }); } },
    draw(c, t, f) { const a = env(t, f.dur, 1, 1); fillA(c, `rgba(15,20,55,${(a * .42).toFixed(3)})`); radial(c, W * .82, H * .14, 0, 70, `rgba(255,240,180,${(a * .55).toFixed(3)})`, 'rgba(255,240,180,0)'); } },
  rain: { cams: [[0, 'sink'], [1.6, 'shiver']], tick(dt, t) { if (t < 2.8) for (let i = 0; i < n(3); i++) if (Math.random() < dt * 70) mk({ x: R(-40, W), y: -20, vx: 120, vy: R(700, 1000), sh: 'streak', col: 'rgba(190,220,255,.75)', lw: 1.4, life: 1.2, fade: .05, bnc: .0001, onLand: p => { p.life = p.age + .01; if (Math.random() < .35) mk({ x: p.x, y: H - 22, sh: 'splash', s: 10, col: '#BAE6FD', life: .35 }); } }); },
    draw(c, t, f) { const a = env(t, f.dur, .6, 1); const g = c.createLinearGradient(0, 0, 0, H * .5); g.addColorStop(0, `rgba(40,48,70,${(a * .55).toFixed(3)})`); g.addColorStop(1, `rgba(40,48,70,${(a * .15).toFixed(3)})`); c.fillStyle = g; c.fillRect(0, 0, W, H); if (t > 1.6 && t < 1.75) fillA(c, 'rgba(230,240,255,.25)'); } },
  party: { cams: [[0, 'punch', .03], [.5, 'bounce'], [.75, 'bounce'], [1, 'punch', .05], [1.25, 'bounce'], [1.5, 'bounce'], [1.75, 'bounce'], [2, 'punch', .04]], tick(dt, t, f) { const b = Math.floor(t / .25); if (b !== f.lb && t < 2.4) { f.lb = b; f.col = pick(PAL.neon); if (b % 2 === 0) for (let i = 0; i < n(8); i++) { const a = R(-2.6, -.5); mk({ x: pick([0, W]), y: H, vx: Math.cos(a) * R(200, 600) * (Math.random() < .5 ? 1 : -1), vy: Math.sin(a) * R(400, 800), ay: 500, sh: 'ribbon', s: R(8, 14), col: pick(PAL.confetti), life: R(1, 1.6) }); } } },
    draw(c, t, f) { const ph = (t % .25) / .25, a = env(t, f.dur, .2, .6); c.save(); c.globalCompositeOperation = 'lighter'; fillA(c, `${f.col || '#FF2EC4'}${Math.round((1 - ph) * a * 50).toString(16).padStart(2, '0')}`); for (let i = 0; i < 4; i++) { const ang = Math.sin(t * 2.4 + i * 1.7) * .7 - Math.PI / 2; c.strokeStyle = `${PAL.neon[i]}AA`; c.lineWidth = 6; c.beginPath(); const x0 = i < 2 ? 0 : W; c.moveTo(x0, H); c.lineTo(x0 + Math.cos(ang) * H * 1.3 * (i < 2 ? 1 : -1), H + Math.sin(ang) * H * 1.3); c.stroke(); } c.restore(); } },
  rage: { cams: [[0, 'tremble'], [1.2, 'quake', 8]], tick(dt, t) { if (t < 2 && Math.random() < dt * 16) mk({ x: R(0, W), y: H + 10, vy: -R(160, 300), sh: 'smoke', s: R(16, 30), grow: 2, col: '#F1F5F9', al: .4, sway: 20, sf: 3, life: R(1, 1.5), fade: .6 }); if (t < 1.8 && Math.random() < dt * 5) mk({ x: R(W * .1, W * .9), y: R(H * .15, H * .7), sh: 'emo', ch: pick(['💢', '😤', '🤬']), s: R(18, 30), grow: .6, life: .7, fade: .4 }); },
    draw(c, t, f) { const p = .5 + .5 * Math.sin(t * 14); radial(c, W / 2, H / 2, Math.min(W, H) * .25, Math.max(W, H) * .7, 'rgba(255,0,0,0)', `rgba(220,20,20,${(env(t, f.dur) * (.22 + p * .2)).toFixed(3)})`); } },
};
// chispas desde un punto (botón Enviar)
export function sparks(x, y, col) { if (reduced()) return; ensure(); size(); for (let i = 0; i < n(14); i++) { const a = R(-Math.PI, 0) + R(-.5, .5), v = R(80, 260); mk({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 380, drag: 1.4, sh: i % 2 ? 'star' : 'spark', s: R(4, 9), col: col || pick(PAL.star), life: R(.5, .9), fade: .6, lw: 2 }); } kick(); }

export function play(id, opt = {}) {
  const def = FX_BY_ID[id], fx = FX[id]; if (!def || !fx || reduced() || document.hidden) return false;
  ensure(); size(); if (run.length >= 2) run.shift(); const f = { id, dur: def.dur, t: 0, ...fx, hx: opt.x ?? W / 2, hy: opt.y ?? H * .42, cq: (fx.cams || []).slice() }; run.push(f); fx.init?.(f);
  kick(); return true;
}
function kick() { cv.style.display = 'block'; if (!raf) { last = 0; frames = 0; acc = 0; spk = 0; raf = requestAnimationFrame(frame); } }
function stopAll() { run = []; P = []; if (raf) cancelAnimationFrame(raf); raf = 0; if (cv) { cx.clearRect(0, 0, cv.width, cv.height); cv.style.display = 'none'; } }
function frame(ts) {
  raf = 0; const dt = Math.min(.05, last ? (ts - last) / 1000 : .016); last = ts;
  // calidad adaptativa: si el teléfono va justo, menos partículas y sin brillos (una sola vez)
  if (!degraded && frames > 3 && dt > .04 && ++spk >= 3) { degraded = true; K = .55; if (P.length > 80) P.length = Math.floor(P.length * .6); }
  if (!degraded && ++frames > 6) { acc += dt; if (frames === 26) { if (acc / 20 > .03) { degraded = true; K = .55; if (P.length > 50) P.length = Math.floor(P.length / 2); } } }
  cx.clearRect(0, 0, W, H);
  TS = 1; for (const f of run) { f.t += dt; while (f.cq.length && f.t >= f.cq[0][0]) { const [, nm, arg] = f.cq.shift(); CAM[nm]?.(arg); } if (f.slow) TS = Math.min(TS, f.slow(f.t)); f.tick?.(dt, f.t, f); }
  for (const f of run) f.draw?.(cx, f.t, f);
  const alive = []; const d2 = dt * TS; for (const p of P) if (step(p, d2)) { draw(p); alive.push(p); } P = alive;
  run = run.filter(f => f.t < f.dur);
  if (!run.length && !tailed) { tailed = true; for (const p of P) p.life = Math.min(p.life, p.age + .7); } else if (run.length) tailed = false; // nada se queda animando
  if (run.length || P.length) raf = requestAnimationFrame(frame); else stopAll();
}
export const active = () => !!raf;
export const EFFECT_IDS = EFFECTS.map(e => e.id);
export const SIGNATURE = Object.fromEntries(Object.entries(FX).map(([k, v]) => [k, (v.cams || []).map(c => c[1]).filter((x, i, a) => a.indexOf(x) === i).join('+') + (v.slow ? '+lento' : '')]));
