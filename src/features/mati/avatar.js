// MATI · avatar orgánico y vivo (SVG + requestAnimationFrame, sin recursos externos).
// Cuerpo de luz que respira y cambia de forma suave (contorno con ruido), ojos que parpadean y miran, mejillas, boca que habla,
// aura y destellos estilo holograma de DUNA. Reacciona al ánimo (alegre, tierna, atenta, preocupada, pensativa, divertida),
// a «pensando» y a «hablando». Se pausa fuera de pantalla o con la app en segundo plano; con «reducir movimiento» queda quieto.
const NS = 'http://www.w3.org/2000/svg';
const MOODS = {
  //          colores (centro, medio, borde)          sonrisa  mejillas cejas   ojos(alto) velocidad
  alegre:     { c: ['#FFD7A8', '#FF8FB8', '#9B7BFF'], smile: 1.0,  cheek: .55, brow: 0,    eye: 1.0,  speed: 1.15 },
  tierna:     { c: ['#FFE0EE', '#FF8FC6', '#B07BFF'], smile: .75,  cheek: .85, brow: 0,    eye: .82,  speed: .8 },
  atenta:     { c: ['#E8FBFF', '#8FD8FF', '#9B7BFF'], smile: .35,  cheek: .25, brow: .15,  eye: 1.08, speed: .9 },
  preocupada: { c: ['#E6ECFF', '#9DB4FF', '#7E78E8'], smile: -.25, cheek: .15, brow: -.8,  eye: .95,  speed: .7 },
  pensativa:  { c: ['#F1E6FF', '#B79BFF', '#6FD8CB'], smile: .1,   cheek: .2,  brow: .45,  eye: .8,   speed: .6 },
  divertida:  { c: ['#FFF2B3', '#FFAF7A', '#FF7AB8'], smile: 1.2,  cheek: .6,  brow: .3,   eye: .7,   speed: 1.35 },
};
const lerp = (a, b, t) => a + (b - a) * t;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(lerp(v, hex(b)[i], t)).toString(16).padStart(2, '0')).join('');
let uid = 0;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function el(tag, attrs = {}, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent?.appendChild(e); return e; }
// contorno suave por puntos (Catmull-Rom → Bézier cúbica cerrada)
function blob(pts) {
  const n = pts.length; let d = `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(2)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(2)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(2)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return d + 'Z';
}

/** Crea el avatar. size en px. Devuelve { el, setMood, setSpeaking, setThinking, pulse, destroy }. */
export function createAvatar(size = 96, { mood = 'tierna', still = false, label = 'MATI' } = {}) {
  const id = 'mt' + (++uid);
  const wrap = document.createElement('span'); wrap.className = 'mati-av'; wrap.style.width = wrap.style.height = size + 'px';
  wrap.setAttribute('role', 'img'); wrap.setAttribute('aria-label', label);
  const svg = el('svg', { viewBox: '0 0 120 120', 'aria-hidden': 'true' }, wrap);
  const defs = el('defs', {}, svg);
  const g = el('radialGradient', { id: id + 'g', cx: '42%', cy: '36%', r: '70%' }, defs);
  const st = [el('stop', { offset: '0' }, g), el('stop', { offset: '.55' }, g), el('stop', { offset: '1' }, g)];
  const ga = el('radialGradient', { id: id + 'a', cx: '50%', cy: '50%', r: '50%' }, defs);
  const sa = [el('stop', { offset: '.35', 'stop-opacity': '.75' }, ga), el('stop', { offset: '1', 'stop-opacity': '0' }, ga)];
  const blur = el('filter', { id: id + 'b', x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs); el('feGaussianBlur', { stdDeviation: '2.2' }, blur);
  const aura = el('circle', { cx: 60, cy: 62, r: 58, fill: `url(#${id}a)` }, svg);
  const glow = el('path', { fill: `url(#${id}g)`, opacity: '.55', filter: `url(#${id}b)` }, svg);
  const body = el('path', { fill: `url(#${id}g)` }, svg);
  const shine = el('ellipse', { cx: 46, cy: 38, rx: 13, ry: 7, fill: '#fff', opacity: '.38', transform: 'rotate(-24 46 38)' }, svg);
  const face = el('g', {}, svg);
  const cheeks = [el('ellipse', { rx: 7, ry: 4.2, fill: '#FF5C9A' }, face), el('ellipse', { rx: 7, ry: 4.2, fill: '#FF5C9A' }, face)];
  const eyes = [0, 1].map(() => { const e = el('g', {}, face); const w = el('ellipse', { rx: 6.2, ry: 7.4, fill: '#2B1B4D' }, e); const hl = el('circle', { r: 2.1, fill: '#fff' }, e); const hl2 = el('circle', { r: 1, fill: '#fff', opacity: '.8' }, e); return { e, w, hl, hl2 }; });
  const brows = [el('path', { stroke: '#2B1B4D', 'stroke-width': 2.2, 'stroke-linecap': 'round', fill: 'none', opacity: '.75' }, face), el('path', { stroke: '#2B1B4D', 'stroke-width': 2.2, 'stroke-linecap': 'round', fill: 'none', opacity: '.75' }, face)];
  const mouth = el('path', { fill: '#4A1C3F', stroke: '#2B1B4D', 'stroke-width': 1.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, face);
  const sparks = [0, 1, 2, 3].map(i => el('circle', { r: i % 2 ? 1.3 : 1.9, fill: '#fff' }, svg));

  // estado actual (interpolado) y objetivo
  const cur = { ...MOODS[mood] || MOODS.tierna, col: (MOODS[mood] || MOODS.tierna).c.slice() };
  let target = MOODS[mood] || MOODS.tierna, moodName = mood;
  let speaking = false, thinking = false, raf = 0, last = 0, t0 = performance.now(), visible = true, blinkAt = 1.5, blinkT = -1, look = [0, 0], lookTo = [0, 0], lookAt = 0, pulseT = -9, talk = 0;
  const seeds = Array.from({ length: 9 }, (_, i) => [Math.random() * 6.28, .6 + Math.random() * .8, i]);

  function frame(now) {
    const t = (now - t0) / 1000; const dt = Math.min(.1, (now - (last || now)) / 1000); last = now;
    // transición suave de ánimo
    const k = 1 - Math.pow(.02, dt);
    for (const p of ['smile', 'cheek', 'brow', 'eye', 'speed']) cur[p] = lerp(cur[p], target[p], k);
    cur.col = cur.col.map((c, i) => mix(c, target.c[i], k));
    st.forEach((s, i) => s.setAttribute('stop-color', cur.col[i])); sa.forEach((s, i) => s.setAttribute('stop-color', cur.col[i ? 2 : 1]));
    // respiración y forma orgánica
    const sp = cur.speed * (thinking ? 1.6 : 1);
    const breath = Math.sin(t * 1.55 * sp) * .5 + .5; // 0..1 (~4 s por ciclo)
    const pulse = Math.max(0, 1 - (t - pulseT) * 1.8);
    const R = 38 + breath * 1.6 + pulse * 4;
    const pts = seeds.map(([ph, amp], i) => { const a = i / seeds.length * Math.PI * 2 - Math.PI / 2; const wob = Math.sin(t * amp * sp + ph) * 2.6 + Math.sin(t * .7 * amp + ph * 2) * 1.4 + (speaking ? Math.sin(t * 9 + i) * talk * 1.2 : 0); const r = R + wob + (i === 0 ? 1.5 : 0); return [60 + Math.cos(a) * r * 1.02, 63 + Math.sin(a) * r * .97 - breath * 1.2]; });
    const d = blob(pts); body.setAttribute('d', d); glow.setAttribute('d', d);
    aura.setAttribute('r', (50 + breath * 5 + pulse * 6).toFixed(2)); aura.setAttribute('opacity', (.55 + breath * .25 + (speaking ? .15 : 0)).toFixed(2));
    // mirada: deriva natural; pensando mira arriba
    if (t > lookAt) { lookTo = thinking ? [(Math.random() - .5) * 3, -3.2] : Math.random() < .55 ? [0, 0] : [(Math.random() - .5) * 5, (Math.random() - .5) * 3]; lookAt = t + 1.2 + Math.random() * 2.6; }
    look = [lerp(look[0], lookTo[0], k * 2), lerp(look[1], lookTo[1], k * 2)];
    // parpadeo (a veces doble)
    if (t > blinkAt && blinkT < 0) { blinkT = 0; blinkAt = t + 2.4 + Math.random() * 3.8; if (Math.random() < .18) blinkAt = t + .32; }
    let lid = 1; if (blinkT >= 0) { blinkT += dt; lid = Math.abs(1 - blinkT / .075); if (blinkT > .15) { blinkT = -1; lid = 1; } }
    const happyEye = Math.max(0, cur.smile - .9); // ojos «risueños» cuando está muy feliz
    const fy = 60 - breath * 1.2 + look[1] * .4;
    eyes.forEach(({ e, w, hl, hl2 }, i) => {
      const x = 60 + (i ? 14 : -14) + look[0], y = fy + look[1] * .5;
      w.setAttribute('cx', x.toFixed(2)); w.setAttribute('cy', y.toFixed(2)); w.setAttribute('ry', Math.max(.6, 7.4 * cur.eye * lid * (1 - happyEye * .5)).toFixed(2)); w.setAttribute('rx', (6.2 + happyEye).toFixed(2));
      hl.setAttribute('cx', (x + 2).toFixed(2)); hl.setAttribute('cy', (y - 2.6 * lid).toFixed(2)); hl.setAttribute('opacity', lid > .4 ? .95 : 0);
      hl2.setAttribute('cx', (x - 2).toFixed(2)); hl2.setAttribute('cy', (y + 2.2 * lid).toFixed(2)); hl2.setAttribute('opacity', lid > .4 ? .8 : 0);
    });
    brows.forEach((b, i) => { const s = i ? 1 : -1, x = 60 + s * 14 + look[0], y = fy - 11 - Math.abs(cur.brow) * 1.5; const tilt = cur.brow * 3.2 * s; /* preocupada: extremo interior arriba */ b.setAttribute('d', `M${x - 5},${y + tilt} Q${x},${y - 2 - (cur.brow > 0 ? cur.brow * 2 : 0)} ${x + 5},${y - tilt}`); b.setAttribute('opacity', (Math.min(.75, Math.abs(cur.brow) * .9 + .05)).toFixed(2)); });
    cheeks.forEach((c, i) => { c.setAttribute('cx', 60 + (i ? 25 : -25) + look[0] * .6); c.setAttribute('cy', (fy + 11).toFixed(2)); c.setAttribute('opacity', (cur.cheek * (.42 + breath * .12)).toFixed(2)); });
    // boca: sonrisa según ánimo; al hablar se abre con un ritmo silábico irregular
    talk = lerp(talk, speaking ? 1 : 0, k * 3);
    const open = talk * (0.35 + 0.65 * Math.abs(Math.sin(t * 11.3) * Math.sin(t * 4.7 + 1))) * 6.5;
    const mx = 60 + look[0] * .7, my = fy + 15, w = 8.5 + cur.smile * 2.2 - open * .25, curve = cur.smile * 6;
    mouth.setAttribute('d', `M${mx - w},${my} Q${mx},${my + curve + open} ${mx + w},${my} Q${mx},${my + curve * .35 + open * .2} ${mx - w},${my}Z`);
    mouth.setAttribute('fill', open > .8 || cur.smile > .6 ? '#4A1C3F' : 'none');
    shine.setAttribute('opacity', (.3 + breath * .12).toFixed(2));
    // destellos en órbita (más vivos al hablar o pensar)
    sparks.forEach((s, i) => { const a = t * (.5 + i * .13) * sp + i * 1.7, rr = 50 + Math.sin(t + i) * 4; s.setAttribute('cx', (60 + Math.cos(a) * rr).toFixed(2)); s.setAttribute('cy', (62 + Math.sin(a) * rr * .55).toFixed(2)); s.setAttribute('opacity', ((Math.sin(t * 2 + i * 2) * .5 + .5) * (speaking || thinking ? .95 : .5)).toFixed(2)); });
    face.setAttribute('transform', `translate(0 ${(-breath * .6).toFixed(2)})`);
  }
  const loop = now => { raf = 0; if (!visible || document.hidden) return; frame(now); raf = requestAnimationFrame(loop); };
  const kick = () => { if (!raf && !still && !reduced() && visible && !document.hidden) raf = requestAnimationFrame(loop); };
  frame(performance.now() + 900); // primer cuadro (y único si está quieto)
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); kick(); }) : null; io?.observe(wrap);
  const onVis = () => kick(); document.addEventListener('visibilitychange', onVis);
  kick();
  const api = {
    el: wrap,
    get mood() { return moodName; },
    setMood(m) { if (MOODS[m]) { target = MOODS[m]; moodName = m; wrap.dataset.mood = m; if (still || reduced()) { Object.assign(cur, target, { col: target.c.slice() }); frame(performance.now()); } } },
    setSpeaking(on) { speaking = !!on; wrap.classList.toggle('talk', speaking); kick(); },
    setThinking(on) { thinking = !!on; wrap.classList.toggle('think', thinking); kick(); },
    pulse() { pulseT = (performance.now() - t0) / 1000; kick(); },
    destroy() { cancelAnimationFrame(raf); raf = 0; io?.disconnect(); document.removeEventListener('visibilitychange', onVis); },
  };
  api.setMood(mood);
  return api;
}
export const MOOD_LIST = Object.keys(MOODS);
