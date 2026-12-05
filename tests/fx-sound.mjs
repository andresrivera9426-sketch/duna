// Sonidos v120: se renderiza cada sonido SIN altavoz (OfflineAudioContext en Chrome) y se mide pico y fuerza (RMS).
// Comprueba: suenan fuerte, no saturan (pico ≤ 1,0 gracias al compresor+limitador), y se callan con «Sonidos» apagado o en llamada.
import { build } from 'esbuild'; import fs from 'node:fs'; import puppeteer from 'puppeteer-core';
const r = await build({ entryPoints: ['src/features/fx/sound.js'], bundle: true, format: 'iife', globalName: 'SNDM', write: false, plugins: [{ name: 'stub', setup(b) { b.onResolve({ filter: /prefs\.js$/ }, () => ({ path: 'prefs', namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const fxPrefs = () => window.__P;' })); } }] });
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] }); const p = await br.newPage(); await p.goto('about:blank');
const res = await p.evaluate(async (code) => {
  const out = {}; const ids = ['confetti', 'fireworks', 'hearts', 'fire', 'lightning', 'butterflies', 'leaves', 'shake', 'stars', 'bubbles', 'notes', 'neon', 'snow', 'smoke', 'cheers', 'sob'];
  for (const id of ids) {
    let oc; window.AudioContext = function () { oc = new OfflineAudioContext(1, 44100 * 3.2, 44100); return oc; }; window.__P = { snd: true, vol: .6 }; window.__duna = {};
    eval(code); const ok = SNDM.playSound(id); const b = await oc.startRendering(); const d = b.getChannelData(0); let pk = 0, sq = 0, loud = 0; for (const x of d) { const a = Math.abs(x); if (a > pk) pk = a; sq += x * x; } const win = 4410; for (let i = 0; i + win < d.length; i += win) { let s = 0; for (let j = i; j < i + win; j++) s += d[j] * d[j]; loud = Math.max(loud, Math.sqrt(s / win)); }
    out[id] = { ok, peak: +pk.toFixed(3), rmsMax: +loud.toFixed(3) };
  }
  window.__P = { snd: false, vol: .6 }; out._off = SNDM.playSound('confetti'); window.__P = { snd: true, vol: .6 }; window.__duna = { call: true }; out._call = SNDM.playSound('confetti');
  return out;
}, r.outputFiles[0].text);
await br.close(); let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
for (const [id, v] of Object.entries(res)) if (!id.startsWith('_')) ok(v.ok && v.peak <= 1.0 && v.rmsMax >= .12, `${id.padEnd(12)} pico ${v.peak} · fuerza máx (RMS 100 ms) ${v.rmsMax}`);
ok(res._off === false, 'Con «Sonidos» apagado no suena'); ok(res._call === false, 'En una llamada no suena');
console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); process.exit(fails ? 1 : 0);
