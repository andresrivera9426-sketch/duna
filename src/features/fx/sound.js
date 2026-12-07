// Sonidos de los efectos: 100 % sintetizados en el teléfono con Web Audio (código propio de DUNA → sin archivos, sin derechos de
// terceros, sin descargas, funcionan sin conexión). v121: CADA efecto tiene su propio diseño sonoro (timbre, contorno de tono,
// ritmo y capas distintas) para que se reconozcan con los ojos cerrados. Todo pasa por compresor + limitador → fuerte sin saturar.
// Se callan con «Sonidos» apagado, volumen 0, durante una llamada o con la app en segundo plano. Volumen por defecto 60 %.
import { fxPrefs } from './prefs.js';
let ac = null, master = null, nb = null, echo = null;
function ctx() {
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); master = ac.createGain();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 8; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .22;
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .08;
    const mk = ac.createGain(); mk.gain.value = 1.6; master.connect(comp).connect(mk).connect(lim).connect(ac.destination);
    // eco (estrellas, nieve, beso)
    echo = ac.createDelay(1); echo.delayTime.value = .19; const fb = ac.createGain(); fb.gain.value = .38; const wet = ac.createGain(); wet.gain.value = .5; echo.connect(fb).connect(echo); echo.connect(wet).connect(master);
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac;
}
function noise() { if (nb) return nb; const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return nb = b; }
const R0 = (a, b) => a + Math.random() * (b - a), pk = a => a[(Math.random() * a.length) | 0];
const env = (v, t, a, g, dur) => { v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + dur); };
// tono con barrido opcional, vibrato y filtro; out = master o eco
const tone = (f, t, dur, type = 'sine', g = .5, to = 0, o2 = {}) => {
  const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + (o2.glide || dur));
  if (o2.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o2.vib; lg.gain.value = o2.depth || f * .03; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + .05); }
  env(v, t, o2.a || .012, g, dur); let n = o; if (o2.lp) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(o2.lp, t); if (o2.lp2) fl.frequency.exponentialRampToValueAtTime(o2.lp2, t + dur); fl.Q.value = o2.q || 1; n = o.connect(fl); }
  n.connect(v).connect(master); if (o2.echo) v.connect(echo); o.start(t); o.stop(t + dur + .05);
};
const hiss = (t, dur, g, ft = 'bandpass', f = 1500, f2 = 0, q = 1, o2 = {}) => {
  const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise(); s.loop = true; fl.type = ft; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + (o2.glide || dur)); fl.Q.value = q;
  env(v, t, o2.a || Math.min(.05, dur / 3), g, dur);
  if (o2.trem) { const l = ac.createOscillator(), lg = ac.createGain(), tg = ac.createGain(); l.frequency.value = o2.trem; lg.gain.value = .5; tg.gain.value = .5; l.connect(lg).connect(tg.gain); s.connect(fl).connect(tg).connect(v); l.start(t); l.stop(t + dur + .05); } else s.connect(fl).connect(v);
  v.connect(master); if (o2.echo) v.connect(echo); s.start(t, Math.random() * .5); s.stop(t + dur + .05);
};
const kick = (t, g = 1, f = 150) => tone(f, t, .32, 'sine', g, 42, { glide: .12, a: .003 });
const click = (t, g = .5, f = 3000) => hiss(t, .025, g, 'highpass', f, 0, 1, { a: .002 });
const wood = (t, f = 1800, g = .5) => { tone(f, t, .07, 'sine', g, f * .9, { a: .002 }); tone(f * 2.7, t, .04, 'sine', g * .3, 0, { a: .002 }); };
const bell = (t, f, g = .3, dur = 1.2, e = 0) => [1, 2.76, 5.4, 8.93].forEach((m, i) => tone(f * m, t, dur / (i + 1), 'sine', g / (i + 1.5), 0, { a: .003, echo: e }));
const SND = {
  // fiesta: pito de fiesta (sube con vibrato) + 3 «pops» de cañón + brillitos
  confetti: t => { tone(330, t, .55, 'sawtooth', .35, 660, { vib: 18, depth: 20, lp: 2200, glide: .25 }); [0, .09, .17].forEach(d => { hiss(t + .3 + d, .06, .9, 'bandpass', 1200, 300, .8, { a: .002 }); kick(t + .3 + d, .6, 200); }); [1568, 2093, 2637, 3136, 2637].forEach((f, i) => tone(f, t + .5 + i * .07, .4, 'triangle', .12)); },
  // pólvora: silbidos que suben + estallido + chisporroteo
  fireworks: t => { [0, .6, 1.25, 1.9].forEach(d => { tone(700, t + d - .5 < t ? t : t + d - .5, .48, 'sine', .14, 2600, { vib: 30, depth: 50 }); hiss(t + d, .9, .9, 'lowpass', 2400, 90); kick(t + d, .9, 110); for (let i = 0; i < 8; i++) click(t + d + .15 + Math.random() * .7, R0(.15, .35), R0(3000, 6000)); }); },
  // amor: latido «lub-dub» x2 + arpa que sube
  hearts: t => { [0, .8].forEach(d => { tone(62, t + d, .16, 'sine', 1, 40, { a: .004 }); tone(58, t + d + .17, .2, 'sine', .8, 38, { a: .004 }); }); [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, t + .3 + i * .06, .9, 'triangle', .16, 0, { a: .003 })); },
  // fuego: encendido (whoosh) + rugido grave + crepitar
  fire: t => { hiss(t, .5, .9, 'bandpass', 250, 2000, 1.2, { a: .08 }); hiss(t + .1, 2.4, 1, 'lowpass', 320, 200, 1, { trem: 7 }); tone(55, t + .1, 2.2, 'sine', .45, 48, { a: .2 }); for (let i = 0; i < 26; i++) click(t + .15 + Math.random() * 2.2, R0(.2, .55), R0(1500, 5000)); },
  // tormenta: chasquido seco + trueno que retumba
  lightning: t => { hiss(t, .09, 1, 'highpass', 2500, 0, 1, { a: .001 }); hiss(t + .06, 2, 1, 'lowpass', 160, 55, 1, { trem: 5, a: .05 }); tone(48, t + .08, 1.6, 'sine', .7, 30); hiss(t + .62, .07, .9, 'highpass', 2200, 0, 1, { a: .001 }); hiss(t + .66, 1.4, .8, 'lowpass', 220, 60, 1, { trem: 4 }); },
  // mariposas: aleteo (ruido con trémolo rápido) + cajita de música
  butterflies: t => { [0, .45, .9].forEach((d, i) => hiss(t + d, .32, 1, 'bandpass', 1400 + i * 300, 2400, 1.2, { trem: 24, a: .02 })); [1568, 2093, 2637, 3136].forEach((f, i) => tone(f, t + .1 + i * .32, .22, 'triangle', .22, f * 1.06, { a: .002 })); },
  // selva: ráfaga de viento + hojas + pájaros (trinos FM)
  leaves: t => { hiss(t, 1.4, 1, 'bandpass', 400, 1400, .9, { glide: .6 }); for (let i = 0; i < 10; i++) hiss(t + .1 + Math.random() * 1.2, .08, .25, 'highpass', 4000); [0, .35, .5, 1.1].forEach(d => { const f = R0(2800, 4200); tone(f, t + .4 + d, .09, 'sine', .3, f * 1.4); tone(f * 1.2, t + .5 + d, .08, 'sine', .25, f * .9); }); },
  // terremoto: retumbo sub + traqueteo
  shake: t => { tone(34, t, 1.9, 'sine', 1, 28, { a: .05 }); hiss(t, 1.9, .9, 'lowpass', 120, 70, 1, { trem: 9 }); for (let i = 0; i < 14; i++) wood(t + Math.random() * 1.6, R0(300, 700), .35); },
  // estrellas: campanita pentatónica con eco + brillo
  stars: t => { [1760, 2093, 2349, 2637, 3136, 3520].sort(() => Math.random() - .5).forEach((f, i) => tone(f, t + .2 + i * .34, .9, 'sine', .22, 0, { a: .002, echo: 1 })); tone(440, t, 2.8, 'sine', .14, 0, { vib: 5, depth: 3, a: 1 }); tone(660, t, 2.8, 'triangle', .07, 0, { a: 1.1 }); },
  // burbujas: «blups» que suben de tono + pop
  bubbles: t => { for (let i = 0; i < 12; i++) { const s = t + i * .13 + Math.random() * .06, f = R0(180, 380); tone(f, s, .09, 'sine', .45, f * 3.2, { a: .003 }); } tone(900, t + 1.7, .05, 'sine', .4, 200, { a: .001 }); },
  // salsa: clave 3-2 + campana + bajo tumbao
  notes: t => { const b = .215; [0, 3, 6, 10, 12].forEach(k => wood(t + k * b, 2200, .5)); [0, 2, 4, 6, 8, 10, 12, 14].forEach((k, i) => { tone(560, t + k * b, .12, 'square', .06, 0, { lp: 2500 }); tone(835, t + k * b, .12, 'square', .05, 0, { lp: 2500 }); }); [[3, 110], [6, 165], [7, 147], [11, 110], [14, 165]].forEach(([k, f]) => tone(f, t + k * b, .3, 'triangle', .5, 0, { lp: 600 })); },
  // neón: arpegio de sintetizador + láseres
  neon: t => { [0, 3, 7, 12, 15, 19, 24, 19].forEach((s, i) => tone(220 * 2 ** (s / 12), t + i * .08, .12, 'square', .14, 0, { lp: 800 + i * 400 })); [0, .7, 1.1].forEach(d => tone(1800, t + .7 + d, .22, 'sine', .3, 160)); },
  // nieve: viento suave + cascabeles
  snow: t => { hiss(t, 3, .3, 'lowpass', 600, 1200, 2, { a: 1, trem: .8 }); for (let i = 0; i < 9; i++) { const s = t + .3 + i * .22; hiss(s, .12, .18, 'bandpass', 7000, 0, 6); tone(R0(2400, 3200), s, .25, 'sine', .05, 0, { echo: 1 }); } bell(t + 2, 1568, .25, 1.4, 1); },
  // humo: exhalación larga «ffhhh» + burbujeo de hookah
  smoke: t => { hiss(t, 1.8, .6, 'lowpass', 1600, 350, .8, { a: .25 }); hiss(t + .1, 1.5, .25, 'bandpass', 900, 500, 2, { a: .3 }); for (let i = 0; i < 9; i++) { const s = t + .2 + i * .1 + Math.random() * .05; tone(R0(70, 120), s, .08, 'sine', .5, R0(150, 220), { a: .004 }); } },
  // brindis: choque de vasos (parciales inarmónicos) + espuma + «¡salud!» del público
  cheers: t => { [0, .65].forEach(d => [2400, 3960, 5520, 7300].forEach((f, i) => tone(f + R0(-30, 30), t + d, 1.1 / (i + 1), 'sine', .2 / (i + 1), 0, { a: .001 }))); hiss(t + .15, 1.4, .25, 'highpass', 5000, 7000, 1); for (let i = 0; i < 8; i++) hiss(t + .3 + Math.random() * .3, 1.2, .2, 'bandpass', R0(500, 1600), 0, R0(4, 8)); },
  // llanto: trombón triste «wah-wah-waaah» + sollozo
  sob: t => { [[311, 0, .36], [294, .4, .36], [277, .8, .36], [262, 1.2, 1.1]].forEach(([f, d, dur], i) => tone(f, t + d, dur, 'sawtooth', .38, i === 3 ? f * .8 : 0, { lp: 400, lp2: 1400, q: 6, vib: i === 3 ? 6 : 0, depth: 8 })); hiss(t + 2.4, .35, .3, 'bandpass', 2500, 1200, 3); },
  // plata: «cha-ching» de caja registradora + monedas que rebotan
  coins: t => { [[2637, 0], [3520, .09]].forEach(([f, d]) => { tone(f, t + d, .5, 'square', .14, 0, { lp: 6000 }); tone(f * 1.5, t + d, .35, 'sine', .1); }); bell(t + .18, 1046, .25, .9); let g = .35; for (let k = 0, s = t + .45, gap = .22; k < 9; k++, s += gap, gap *= .78, g *= .88) tone(R0(3800, 4800), s, .07, 'sine', g, 0, { a: .001 }); },
  // carcajada: sílabas «ja-ja-ja» (formantes) que bajan + risitas
  laugh: t => { for (let i = 0; i < 7; i++) { const s = t + i * .13, f = 300 - i * 14; tone(f, s, .1, 'sawtooth', .38, f * .92, { lp: 1100, q: 5, a: .006 }); tone(f, s, .1, 'sawtooth', .18, 0, { lp: 2400, q: 8, a: .006 }); } [0, .1, .2].forEach(d => tone(900, t + 1 + d, .08, 'sine', .25, 1600)); },
  // mente volada: subida → ¡BUM! → pitido de oído
  mindblown: t => { hiss(t, .35, .5, 'bandpass', 300, 5000, 2); tone(120, t, .35, 'sawtooth', .2, 900, { lp: 2000 }); kick(t + .35, 1, 120); hiss(t + .35, 1.3, 1, 'lowpass', 3000, 60); tone(40, t + .35, 1.2, 'sine', .9, 25); tone(3600, t + .55, 1.6, 'sine', .07, 0, { a: .2 }); },
  // besito: «mua» + pop + brillito
  kiss: t => { hiss(t, .22, .5, 'lowpass', 600, 2200, 4); tone(320, t + .02, .2, 'sine', .3, 620); tone(1200, t + .24, .06, 'sine', .7, 250, { a: .001 }); tone(2093, t + .34, .5, 'triangle', .12, 0, { echo: 1 }); tone(2637, t + .42, .5, 'triangle', .1, 0, { echo: 1 }); },
  // a dormir: ronquido (ruido grave que respira) + silbidito al exhalar
  sleep: t => { [0, 1.5].forEach(d => { hiss(t + d, .8, 1, 'bandpass', 160, 260, 3, { trem: 28, a: .4 }); tone(70, t + d, .8, 'sawtooth', .35, 90, { lp: 380, a: .4, vib: 28, depth: 12 }); tone(1300, t + d + .85, .55, 'sine', .14, 1750, { a: .15 }); }); },
  // aguacero: gotas sueltas + lluvia constante + trueno lejano
  rain: t => { hiss(t, 3.2, .3, 'bandpass', 3000, 2500, .6, { a: .6 }); for (let i = 0; i < 40; i++) click(t + Math.random() * 3, R0(.08, .25), R0(2000, 7000)); hiss(t + 1.6, 1.4, .5, 'lowpass', 140, 60, 1, { trem: 3 }); },
  // rumba: subida → caída del bajo + bombo a negras + hi-hat
  party: t => { hiss(t, .45, .4, 'bandpass', 400, 6000, 2); tone(110, t + .45, .9, 'sine', .9, 38); for (let i = 0; i < 9; i++) { kick(t + .45 + i * .25, .95); click(t + .57 + i * .25, .3, 8000); } [55, 55, 73, 65].forEach((f, i) => tone(f, t + .45 + i * .5, .45, 'sawtooth', .25, 0, { lp: 300 })); },
  // rabia: gruñido + pitido de olla a presión + pisotón
  rage: t => { tone(85, t, .9, 'sawtooth', .45, 70, { lp: 500, vib: 16, depth: 9 }); kick(t, 1, 90); kick(t + .5, .9, 90); tone(1900, t + .6, 1.4, 'sine', .12, 2600, { vib: 9, depth: 60, a: .3 }); hiss(t + .6, 1.4, .2, 'highpass', 4000); },
};
export const SOUND_IDS = Object.keys(SND);
/** Reproduce el sonido de un efecto. Devuelve true si sonó. Se calla en llamadas y con volumen 0. */
export function playSound(id, vol) {
  const p = fxPrefs(); if (!p.snd) return false; const v = vol ?? p.vol; if (!(v > 0) || !SND[id]) return false;
  if (window.__duna?.call || document.hidden) return false;
  const a = ctx(); if (!a) return false; if (a.state !== 'running') { a.resume().catch(() => {}); }
  master.gain.value = Math.min(1, v) * 0.9; try { SND[id](a.currentTime + .02); return true; } catch { return false; }
}
