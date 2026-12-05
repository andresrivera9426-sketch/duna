// Sonidos de los efectos: sintetizados en el teléfono con Web Audio (código propio de DUNA → sin archivos de audio, sin derechos de
// terceros, sin descargas, funcionan sin conexión). v120: capas «brutales» (bajos que caen, explosiones, subidas, barridos, público)
// pasando por un compresor + limitador para que suenen fuerte SIN saturar. Volumen por defecto 60 % (ajustable en Ajustes).
// El interruptor de silencio del iPhone silencia Web Audio; en Android se usa el volumen multimedia (y se calla si hay una llamada o un audio sonando).
import { fxPrefs } from './prefs.js';
let ac = null, master = null, nb = null;
function ctx() {
  if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); master = ac.createGain(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 8; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .22; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .08; const mk = ac.createGain(); mk.gain.value = 1.6; master.connect(comp).connect(mk).connect(lim).connect(ac.destination); }
  if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac;
}
function noise() { if (nb) return nb; const b = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return nb = b; }
const tone = (f, t, dur, type = 'sine', g = .5, to = 0) => { const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + .015); v.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(v).connect(master); o.start(t); o.stop(t + dur + .03); };
const hiss = (t, dur, g, ft = 'bandpass', f = 1500, f2 = 0, q = 1) => { const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise(); fl.type = ft; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q; v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + Math.min(.05, dur / 3)); v.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl).connect(v).connect(master); s.start(t, Math.random() * .4); s.stop(t + dur + .03); };

// ---- capas ----
const boom = (t, g = 1, f = 150) => { tone(f, t, .9, 'sine', g, 34); tone(f * .5, t, 1.1, 'sine', g * .8, 28); hiss(t, .5, g * .7, 'lowpass', 1200, 60); hiss(t, .03, g * .5, 'highpass', 3000); };
const drop = (t, g = .9) => { tone(240, t, 1.3, 'sine', g, 32); const o = ac.createOscillator(), fl = ac.createBiquadFilter(), v = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(30, t + 1.2); fl.type = 'lowpass'; fl.frequency.setValueAtTime(900, t); fl.frequency.exponentialRampToValueAtTime(80, t + 1.2); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g * .5, t + .02); v.gain.exponentialRampToValueAtTime(.0001, t + 1.25); o.connect(fl).connect(v).connect(master); o.start(t); o.stop(t + 1.3); };
const riser = (t, d = .5, g = .4) => { const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise(); fl.type = 'bandpass'; fl.Q.value = 2; fl.frequency.setValueAtTime(400, t); fl.frequency.exponentialRampToValueAtTime(7000, t + d); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g, t + d * .95); v.gain.exponentialRampToValueAtTime(.0001, t + d + .04); s.connect(fl).connect(v).connect(master); s.start(t, Math.random() * .3); s.stop(t + d + .06); tone(200, t, d, 'sawtooth', g * .25, 900); };
const whoosh = (t, d = .45, g = .7) => hiss(t, d, g, 'bandpass', 300, 3200, 1.4);
const blast = (t, g = 1) => { boom(t, g, 120); hiss(t, 1.4, g, 'lowpass', 3500, 70); for (let i = 0; i < 7; i++) hiss(t + .15 + Math.random() * .7, .04, g * .4, 'highpass', 2500 + Math.random() * 3000); };
const crowd = (t, d = 1.4, g = .35) => { for (let i = 0; i < 9; i++) { const st = t + Math.random() * .25; hiss(st, d * R0(.7, 1), g, 'bandpass', R0(700, 2600), 0, R0(3, 7)); } for (let i = 0; i < 4; i++) { const st = t + Math.random() * .3, f = R0(260, 420); tone(f, st, d * .8, 'sawtooth', g * .12, f * R0(1.2, 1.5)); } [0, .12, .21, .33, .42, .55, .63, .74].forEach(k => hiss(t + .25 + k + Math.random() * .05, .05, g * .8, 'highpass', 1400)); };
const R0 = (a, b) => a + Math.random() * (b - a);
const SND = {
  confetti: t => { whoosh(t, .3, .8); boom(t + .2, 1); crowd(t + .25, 1.6, .4); hiss(t, .09, .9, 'bandpass', 2200, 0, 2); [523, 659, 784, 1047].forEach((f, i) => tone(f, t + .05 + i * .06, .18, 'triangle', .25)); hiss(t + .25, .5, .18, 'highpass', 4000); },
  fireworks: t => { riser(t, .42, .45); blast(t + .45, .9); blast(t + 1.05, .8); blast(t + 1.7, .8); crowd(t + .6, 1.8, .3); tone(500, t, .45, 'sine', .22, 2200); hiss(t + .45, .8, 1, 'lowpass', 400, 60); tone(90, t + .45, .6, 'sine', .8, 38); [0, .12, .2, .33, .45].forEach(d => hiss(t + .95 + d, .06, .35, 'highpass', 3500)); },
  hearts: t => { boom(t, .9, 110); boom(t + .32, .8, 110); whoosh(t + .55, .5, .5); [0, .3].forEach(d => { tone(70, t + d, .16, 'sine', .8, 45); tone(70, t + d + .15, .16, 'sine', .6, 45); }); tone(784, t + .65, .5, 'sine', .22); tone(1175, t + .75, .5, 'sine', .14); },
  fire: t => { whoosh(t, .4, .9); blast(t + .05, .9); hiss(t + .2, 2, .6, 'lowpass', 800, 300); hiss(t, 1.2, .55, 'bandpass', 500, 1400, .8); for (let i = 0; i < 9; i++) hiss(t + .1 + Math.random() * 1, .03, .45, 'highpass', 2500 + Math.random() * 2500); },
  lightning: t => { blast(t + .02, 1); drop(t + .3, .7); hiss(t, .12, 1, 'highpass', 1800); hiss(t + .05, 1.3, 1, 'lowpass', 220, 50); tone(60, t + .08, 1, 'sine', .7, 30); hiss(t + .32, .1, .8, 'highpass', 1500); },
  butterflies: t => { whoosh(t, .7, .6); boom(t, .5, 200); [1318, 1568, 1976, 2349, 1760].forEach((f, i) => tone(f, t + i * .09, .6, 'sine', .14)); },
  leaves: t => { whoosh(t, .6, .8); whoosh(t + .4, .6, .6); boom(t, .55, 160); hiss(t, .6, .35, 'highpass', 3000, 6000); hiss(t + .35, .7, .3, 'bandpass', 4500, 2500, .6); },
  shake: t => { drop(t, 1); blast(t + .05, 1); blast(t + .7, .7); tone(80, t, .22, 'sine', .9, 40); hiss(t, .18, .6, 'lowpass', 300, 80); tone(70, t + .2, .22, 'sine', .8, 36); hiss(t + .4, .3, .35, 'lowpass', 200, 60); },
  stars: t => { riser(t, .35, .35); boom(t + .35, .8, 180); [2093, 2637, 3136, 2637, 3520].forEach((f, i) => tone(f, t + i * .1, .35, 'triangle', .12)); },
  bubbles: t => { whoosh(t, .5, .5); boom(t, .5, 220); [0, .12, .26, .4].forEach((d, i) => tone(300 + i * 90, t + d, .12, 'sine', .35, 900 + i * 120)); },
  notes: t => { drop(t, .8); boom(t + .45, .7); boom(t + .9, .7); crowd(t + .3, 1.4, .3); [523, 659, 784, 880, 784, 1047].forEach((f, i) => { tone(f, t + i * .1, .22, 'triangle', .28); tone(f * 2, t + i * .1, .1, 'sine', .08); }); },
  neon: t => { riser(t, .4, .4); drop(t + .4, .9); boom(t + .8, .6, 200); const o = ac.createOscillator(), fl = ac.createBiquadFilter(), v = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 110; fl.type = 'lowpass'; fl.frequency.setValueAtTime(200, t); fl.frequency.exponentialRampToValueAtTime(3500, t + .5); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(.35, t + .1); v.gain.exponentialRampToValueAtTime(.0001, t + .7); o.connect(fl).connect(v).connect(master); o.start(t); o.stop(t + .75); tone(1800, t + .55, .15, 'square', .15, 400); },
  smoke: t => { whoosh(t, .9, .7); boom(t, .8, 90); hiss(t + .3, 1.6, .4, 'lowpass', 500, 150); hiss(t, 1.1, .5, 'lowpass', 900, 250); hiss(t + .15, .9, .22, 'bandpass', 500, 300, .5); tone(110, t, .9, 'sine', .12, 70); },
  cheers: t => { boom(t + .02, .9); crowd(t + .15, 1.8, .45); [2637, 3520].forEach((f, i) => { tone(f, t + i * .02, .5, 'triangle', .3); tone(f * 1.5, t + i * .02, .3, 'sine', .08); }); hiss(t + .05, .7, .25, 'highpass', 5000); [0, .08, .17, .27].forEach(d => hiss(t + .2 + d, .05, .3, 'highpass', 3500)); tone(392, t + .35, .35, 'triangle', .12); tone(523, t + .45, .4, 'triangle', .12); },
  sob: t => { drop(t, .7); hiss(t, 2, .35, 'lowpass', 1500, 300); boom(t + .6, .6, 90); [[311, 294, 0], [294, 277, .38], [277, 262, .76], [262, 185, 1.14]].forEach(([a, b, d], i) => { tone(a, t + d, i === 3 ? .8 : .34, 'sawtooth', .07, b); tone(a / 2, t + d, i === 3 ? .8 : .34, 'triangle', .22, b / 2); }); },
  snow: t => { whoosh(t, 1, .5); boom(t, .4, 200); [1568, 1976, 2349, 1976].forEach((f, i) => tone(f, t + i * .14, .7, 'sine', .1)); },
};
export const SOUND_IDS = Object.keys(SND);
/** Reproduce el sonido de un efecto. Devuelve true si sonó. Se calla en llamadas y con volumen 0. */
export function playSound(id, vol) {
  const p = fxPrefs(); if (!p.snd) return false; const v = vol ?? p.vol; if (!(v > 0) || !SND[id]) return false;
  if (window.__duna?.call || document.hidden) return false;
  const a = ctx(); if (!a) return false; if (a.state !== 'running') { a.resume().catch(() => {}); }
  master.gain.value = Math.min(1, v) * 0.9; try { SND[id](a.currentTime + .01); return true; } catch { return false; }
}
