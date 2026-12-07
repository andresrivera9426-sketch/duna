// Sonidos v121: se renderiza cada sonido SIN altavoz (OfflineAudioContext en Chrome) y se mide pico, fuerza (RMS) y «huella».
// Comprueba: los 24 suenan fuerte, no saturan (pico ≤ 1,0 gracias al compresor+limitador), se callan con «Sonidos» apagado o en
// llamada, y (v121) que NINGÚN par de sonidos se parezca: huella = contorno de volumen + brillo (cruces por cero) cada 90 ms.
import { build } from 'esbuild'; import puppeteer from 'puppeteer-core';
const r = await build({ entryPoints: ['src/features/fx/sound.js'], bundle: true, format: 'iife', globalName: 'SNDM', write: false, plugins: [{ name: 'stub', setup(b) { b.onResolve({ filter: /prefs\.js$/ }, () => ({ path: 'prefs', namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const fxPrefs = () => window.__P;' })); } }] });
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] }); const p = await br.newPage(); await p.goto('about:blank');
const res = await p.evaluate(async (code) => {
  const out = {}; eval(code); const ids = SNDM.SOUND_IDS;
  for (const id of ids) {
    let oc; window.AudioContext = function () { oc = new OfflineAudioContext(1, 44100 * 3.6, 44100); return oc; }; window.__P = { snd: true, vol: .6 }; window.__duna = {};
    eval(code); const ok = SNDM.playSound(id); const b = await oc.startRendering(); const d = b.getChannelData(0); let pk = 0, loud = 0; const env = [], zc = [];
    for (const x of d) { const a = Math.abs(x); if (a > pk) pk = a; }
    const win = 3969; for (let i = 0; i + win < d.length; i += win) { let s = 0, z = 0; for (let j = i; j < i + win; j++) { s += d[j] * d[j]; if (j > i && (d[j] >= 0) !== (d[j - 1] >= 0)) z++; } const rms = Math.sqrt(s / win); loud = Math.max(loud, rms); env.push(rms); zc.push(rms > .01 ? z / win : 0); }
    out[id] = { ok, peak: +pk.toFixed(3), rmsMax: +loud.toFixed(3), env, zc };
  }
  window.__P = { snd: false, vol: .6 }; out._off = SNDM.playSound('confetti'); window.__P = { snd: true, vol: .6 }; window.__duna = { call: true }; out._call = SNDM.playSound('confetti');
  return out;
}, r.outputFiles[0].text);
await br.close(); let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const ids = Object.keys(res).filter(k => !k.startsWith('_')); ok(ids.length === 24, `${ids.length} sonidos (uno por efecto)`);
for (const id of ids) { const v = res[id]; const mz = v.zc.filter(x => x).reduce((a, b, _, A) => a + b / A.length, 0); v.mz = mz; ok(v.ok && v.peak <= 1.0 && v.rmsMax >= .12, `${id.padEnd(12)} pico ${v.peak} · fuerza máx (RMS) ${v.rmsMax} · brillo ${(mz * 22050).toFixed(0)} Hz · dura ${(v.env.filter(x => x > v.rmsMax * .1).length * .09).toFixed(1)} s`); }
// huella: vector [contorno normalizado, brillo normalizado]; distancia = 1 − coseno
const fp = id => { const v = res[id], m = v.rmsMax || 1; return [...v.env.map(x => x / m), ...v.zc.map(x => Math.min(1, x * 8))]; };
const dist = (a, b) => { let d = 0, na = 0, nb = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return 1 - d / Math.sqrt(na * nb); };
const pairs = []; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) pairs.push([ids[i], ids[j], dist(fp(ids[i]), fp(ids[j]))]); pairs.sort((a, b) => a[2] - b[2]);
console.log('   pares más parecidos: ' + pairs.slice(0, 4).map(([a, b, d]) => `${a}/${b} ${d.toFixed(2)}`).join(' · '));
ok(pairs[0][2] >= .08, `Ningún par de sonidos es casi igual (distancia mínima ${pairs[0][2].toFixed(2)} ≥ 0,08; en v120 todos compartían el mismo «bum» y público)`);
ok(res._off === false, 'Con «Sonidos» apagado no suena'); ok(res._call === false, 'En una llamada no suena');
console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); process.exit(fails ? 1 : 0);
