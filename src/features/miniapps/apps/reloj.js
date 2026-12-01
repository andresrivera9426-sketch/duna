// Cronómetro, temporizador y hora en otras ciudades (sin internet)
import { h } from '../../../shared/ui.js';
const fmt = ms => { const s = Math.max(0, Math.round(ms / 1000)); const hh = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (hh ? hh + ':' : '') + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0'); };
const CITIES = [['Bogotá', 'America/Bogota'], ['Madrid', 'Europe/Madrid'], ['Miami / Nueva York', 'America/New_York'], ['Ciudad de México', 'America/Mexico_City'], ['Buenos Aires', 'America/Argentina/Buenos_Aires'], ['Londres', 'Europe/London'], ['Tokio', 'Asia/Tokyo']];
export function mount(ctx) {
  // Cronómetro
  let t0 = 0, acc = 0, run = false;
  const sw = h('b', { class: 'rl-big', id: 'rl-sw' }, '00:00'); const laps = h('ol', { class: 'rl-laps' });
  const swB = h('button', { class: 'btn primary sm', onclick: () => { if (run) { acc += Date.now() - t0; run = false; swB.textContent = 'Seguir'; } else { t0 = Date.now(); run = true; swB.textContent = 'Pausar'; } } }, 'Iniciar');
  // Temporizador
  const min = h('input', { type: 'number', min: 0, max: 600, value: 5, 'aria-label': 'Minutos', id: 'rl-min' });
  const tm = h('b', { class: 'rl-big', id: 'rl-tm' }, '05:00'); let end = 0, left = 0;
  const tmB = h('button', { class: 'btn primary sm', onclick: () => { if (end) { left = end - Date.now(); end = 0; tmB.textContent = 'Seguir'; } else { end = Date.now() + (left || (+min.value || 0) * 60000); left = 0; tmB.textContent = 'Pausar'; } } }, 'Iniciar');
  const clocks = h('div', { class: 'rl-cities' });
  const tick = () => {
    if (!ctx.body.isConnected) return clearInterval(iv);
    sw.textContent = fmt(acc + (run ? Date.now() - t0 : 0));
    if (end) { const r = end - Date.now(); tm.textContent = fmt(r); if (r <= 0) { end = 0; left = 0; tmB.textContent = 'Iniciar'; navigator.vibrate?.([300, 150, 300]); try { const a = new AudioContext(), o = a.createOscillator(); o.connect(a.destination); o.frequency.value = 880; o.start(); o.stop(a.currentTime + 0.6); } catch {} } }
    else if (!left) tm.textContent = fmt((+min.value || 0) * 60000);
    clocks.innerHTML = ''; for (const [n, z] of CITIES) clocks.append(h('div', null, h('span', null, n), h('b', null, new Date().toLocaleTimeString('es-CO', { timeZone: z, hour: 'numeric', minute: '2-digit' }))));
  };
  const iv = setInterval(tick, 250);
  ctx.body.append(h('div', { class: 'ap rl' },
    h('h4', { class: 'sec-t' }, 'Cronómetro'), sw, h('div', { class: 'fx-form' }, swB, h('button', { class: 'btn ghost sm', onclick: () => { if (run || acc) laps.prepend(h('li', null, sw.textContent)); } }, 'Vuelta'), h('button', { class: 'btn ghost sm', onclick: () => { acc = 0; run = false; swB.textContent = 'Iniciar'; laps.innerHTML = ''; } }, 'Reiniciar')), laps,
    h('h4', { class: 'sec-t' }, 'Temporizador'), tm, h('div', { class: 'fx-form' }, h('label', null, 'Minutos ', min), tmB, h('button', { class: 'btn ghost sm', onclick: () => { end = 0; left = 0; tmB.textContent = 'Iniciar'; } }, 'Reiniciar')),
    h('p', { class: 'fine' }, 'El temporizador suena mientras DUNA está abierta. Para avisos con la app cerrada usa «Notas y recordatorios».'),
    h('h4', { class: 'sec-t' }, 'Hora en otras ciudades'), clocks));
  tick();
}
