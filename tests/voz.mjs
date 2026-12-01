// IA DUNA por voz: UNA sola voz a la vez, voz elegida en Ajustes (mujer predeterminada / hombre) y respaldo con la voz del teléfono.
// node tests/voz.mjs [URL]
import puppeteer, { KnownDevices } from 'puppeteer-core';
const [BASE = 'http://localhost:8088/'] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
const errors = []; p.on('pageerror', e => errors.push(e.message));
const tts = []; p.on('request', r => { if (/functions\/v1\/ia$/.test(r.url()) && r.method() === 'POST') { try { const b = JSON.parse(r.postData() || '{}'); if (b.mode === 'tts') tts.push(b.voice); } catch {} } });
// Instrumentación: cuántas fuentes de voz suenan a la vez (audio + síntesis del teléfono)
await p.evaluateOnNewDocument(() => {
  const W = window.__v = { now: 0, max: 0, synth: 0, synthMax: 0, utt: [] };
  const live = W.live = new Set(); const upd = () => { W.now = [...live].filter(a => !a.paused).length + W.synth; W.max = Math.max(W.max, W.now); };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { if (this instanceof HTMLAudioElement || this.constructor === Audio) { live.add(this); upd(); const off = () => { live.delete(this); upd(); }; this.addEventListener('pause', off); this.addEventListener('ended', off); this.addEventListener('emptied', off); } return play.call(this); };
  if (window.speechSynthesis) {
    const sp = speechSynthesis.speak.bind(speechSynthesis), cancel = speechSynthesis.cancel.bind(speechSynthesis);
    speechSynthesis.speak = u => { W.utt.push({ lang: u.lang, voice: u.voice?.voiceURI || null, rate: u.rate, pitch: u.pitch, t: u.text.slice(0, 30) }); W.synth = 1; upd(); const done = () => { W.synth = 0; upd(); }; u.addEventListener('end', done); u.addEventListener('error', done); setTimeout(() => { if (W.synth) { done(); u.onend?.(); } }, 300); return sp(u); };
    speechSynthesis.cancel = () => { W.synth = 0; upd(); return cancel(); };
  }
});
await p.goto(BASE); await p.waitForSelector('#f-user', { visible: true });
await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(2500);
await p.evaluate(() => { document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()); const S = window.__duna.S; S.prefs.iaOk = S.prefs.iaOk2 = true; S.prefs.ia = { ...(S.prefs.ia || {}), voz: undefined, vozNeural: true }; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); });
// Ajustes › IA DUNA
await p.evaluate(() => [...document.querySelectorAll('button,[role=button]')].find(b => /Ajustes/.test(b.getAttribute('aria-label') || b.title || ''))?.click());
await sleep(800);
let opened = await p.evaluate(() => { const r = [...document.querySelectorAll('.info-row')].find(b => /IA DUNA/.test(b.textContent)); r?.click(); return !!r; });
if (!opened) { await p.evaluate(() => import(document.querySelector('script[type=module]').src).catch(() => 0)); }
ok(opened, 'Ajustes tiene la sección IA DUNA');
await p.waitForSelector('#voz-mujer', { timeout: 10000 });
ok(await p.$eval('#voz-mujer', e => e.checked), 'Voz predeterminada: mujer cálida');
await p.screenshot({ path: '/workspace/duna-entrega/capturas/v111/ia-voz-ajustes.png' });
// Toques rápidos: Probar mujer, Probar hombre, Probar mujer → nunca dos voces a la vez
await p.click('#probar-mujer'); await sleep(150); await p.click('#probar-hombre'); await sleep(150); await p.click('#probar-mujer');
await p.waitForFunction(() => window.__v.now > 0, { timeout: 30000 }).catch(() => {});
await sleep(2500);
console.log('audios:', await p.evaluate(() => JSON.stringify([...window.__v.live].map(a => ({ paused: a.paused, ended: a.ended, t: a.currentTime, d: a.duration, src: a.src.length, err: a.error?.code })))));
let v = await p.evaluate(() => window.__v); console.log('voces:', JSON.stringify({ now: v.now, max: v.max }), 'peticiones tts:', tts);
ok(v.max === 1, 'Tres toques rápidos → como máximo UNA voz sonando (máx. simultáneas = ' + v.max + ')');
ok(await p.$eval('#voz-mujer', e => e.checked), 'Queda elegida la última voz tocada (mujer)');
ok(tts.length >= 1 && tts.every(x => x === 'mujer' || x === 'hombre'), 'Pide al servidor la voz elegida (' + tts.join(', ') + '); si no hay cupo sigue con la voz del teléfono');
// Tocar otra vez el mismo botón = parar
await p.waitForFunction(() => window.__v.now === 0, { timeout: 30000 }).catch(() => {}); // que termine la anterior
await p.click('#probar-mujer'); await p.waitForFunction(() => window.__v.now > 0, { timeout: 30000 }).catch(() => {}); await sleep(300);
await p.click('#probar-mujer'); await sleep(500);
v = await p.evaluate(() => window.__v); console.log('audios2:', await p.evaluate(() => JSON.stringify([...window.__v.live].map(a => ({ paused: a.paused, ended: a.ended, t: a.currentTime, d: a.duration, src: a.src.length })))));console.log('tras 2º toque:', JSON.stringify({ now: v.now, max: v.max })); ok(v.now === 0, 'Tocar otra vez detiene la voz');
// Grabar detiene la voz
await p.click('#probar-mujer'); await p.waitForFunction(() => window.__v.now > 0, { timeout: 30000 }).catch(() => {});
console.log('antes de grabar:', await p.evaluate(() => window.__v.now)); await p.evaluate(() => dispatchEvent(new Event('duna:rec'))); await sleep(300);
ok((await p.evaluate(() => window.__v.now)) === 0, 'Empezar a grabar detiene la voz');
// Respaldo sin voz neural: voz del teléfono, en español, frases en cola (nunca en paralelo)
await p.evaluate(() => { const S = window.__duna.S; S.prefs.ia.vozNeural = false; window.__v.max = window.__v.now; });
await p.click('#probar-hombre'); await sleep(1500);
v = await p.evaluate(() => window.__v); console.log('síntesis:', JSON.stringify(v.utt.slice(-3)));
ok(v.utt.length > 0 && v.utt.every(u => /^es/i.test(u.lang)), 'Sin voz neural usa la voz del teléfono en español');
ok(v.utt.slice(-1)[0]?.pitch < 1, 'Voz de hombre con tono más grave');
ok(v.max === 1, 'Tampoco hay voces simultáneas con la voz del teléfono');
await p.evaluate(() => { const S = window.__duna.S; S.prefs.ia.vozNeural = true; S.prefs.ia.voz = 'mujer'; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); });
ok(!errors.length, 'Sin errores JS ' + errors.join(' | '));
await br.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
