// IA DUNA de punta a punta en el navegador: conversación de varios turnos que mantiene el hilo, pregunta por voz (micrófono simulado
// con una grabación real) con respuesta hablada, y medición de cuántas voces suenan a la vez (debe ser máx. 1).
// node tests/ia-flujo.mjs [URL] [carpeta]
import puppeteer, { KnownDevices } from 'puppeteer-core'; import fs from 'node:fs';
const URL_ = process.argv[2] || 'http://localhost:8098/'; const OUT = process.argv[3] || '/workspace/duna-entrega/capturas/v121-ia'; fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms)); let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const WAV = new URL('./fixtures/pregunta-voz.wav', import.meta.url).pathname;
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + WAV] });
const ctxB = br.defaultBrowserContext(); await ctxB.overridePermissions(URL_.replace(/\/$/, ''), ['microphone']);
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']); await p.emulateTimezone('America/Bogota');
const errors = []; p.on('pageerror', e => errors.push(e.message));
const iaCalls = []; p.on('request', r => { if (/functions\/v1\/ia$/.test(r.url()) && r.method() === 'POST') { try { const b = JSON.parse(r.postData() || '{}'); iaCalls.push({ mode: b.mode, text: b.text, hist: b.history?.length, summary: !!b.summary, mem: b.memory?.length, recap: b.recap?.length, learn: b.learn?.length, tts: b.tts || null, audio: !!b.audio, at: Date.now() }); } catch {} } });
// Medidor de voces: cada <audio>/<video> que suena y cada frase de speechSynthesis cuenta como una voz activa
await p.evaluateOnNewDocument(() => {
  const v = window.__voces = { act: new Set(), max: 0, starts: 0, log: [] };
  const mark = (id, on) => { if (on) { if (!v.act.has(id)) v.starts++; v.act.add(id); } else v.act.delete(id); v.max = Math.max(v.max, v.act.size); v.log.push([Date.now() % 1e6, id, on ? 'on' : 'off', v.act.size]); };
  const P = HTMLMediaElement.prototype, op = P.play;
  P.play = function () { if (!this.__w) { this.__w = 'a' + Math.random().toString(36).slice(2, 6); this.addEventListener('playing', () => mark(this.__w, true)); for (const e of ['pause', 'ended', 'emptied', 'error']) this.addEventListener(e, () => mark(this.__w, false)); } return op.apply(this, arguments); };
  if (window.speechSynthesis) { const ss = window.speechSynthesis, sp = ss.speak.bind(ss); ss.speak = u => { const id = 's' + Math.random().toString(36).slice(2, 6); u.addEventListener('start', () => mark(id, true)); u.addEventListener('end', () => mark(id, false)); u.addEventListener('error', () => mark(id, false)); sp(u); }; }
});
const voces = () => p.evaluate(() => ({ act: window.__voces.act.size, max: window.__voces.max, starts: window.__voces.starts }));
const resetVoces = () => p.evaluate(() => { window.__voces.max = window.__voces.act.size; window.__voces.starts = 0; });
await p.goto(URL_, { waitUntil: 'networkidle2' });
await p.screencast({ path: OUT + '/conversacion.webm' }).then(r => (globalThis.rec = r)).catch(e => console.log('sin video:', e.message));
if (await p.$('#f-user')) { await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit'); }
await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 }); await sleep(2500);
await p.evaluate(() => { document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()); window.__duna.holo?.dismiss?.(true); const S = window.__duna.S; S.prefs.iaOk = S.prefs.iaOk2 = true; S.prefs.ia = { ...(S.prefs.ia || {}), autoVoz: true, vozNeural: true, holoVoz: false }; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); });
await p.evaluate(() => { location.hash = '#/c/ia-duna'; }); await p.waitForSelector('#ia-input', { timeout: 15000 }); await sleep(800);
// conversación limpia
await p.evaluate(() => document.querySelector('#conv-head .acts button')?.click()); await sleep(400);
await p.evaluate(() => [...document.querySelectorAll('button,[role=menuitem]')].find(b => /Borrar conversación/.test(b.textContent))?.click()); await sleep(400);
await p.evaluate(() => [...document.querySelectorAll('.sheet-wrap button')].find(b => /^Borrar$/.test(b.textContent.trim()))?.click()); await sleep(600);
const nAI = () => p.$$eval('#msgs .bubble.ai:not(.ia-err)', x => x.length).catch(() => 0);
const lastAI = () => p.evaluate(() => [...document.querySelectorAll('#msgs .bubble.ai .txt')].pop()?.innerText || '');
const waitReply = async (n0, ms = 90000) => { const t0 = Date.now(); const prev = await lastAI().catch(() => ''); await sleep(600); while (Date.now() - t0 < ms) { if (!(await p.$('#ia-typing')) && (await p.$$eval('#msgs .bubble.ai', x => x.length)) > n0 && (await lastAI()) !== prev) return Date.now() - t0; await sleep(400); } return -1; };
async function enviar(texto, shot) {
  const n0 = await p.$$eval('#msgs .bubble.ai', x => x.length);
  await p.click('#ia-input'); await p.type('#ia-input', texto, { delay: 8 }); await sleep(150); await p.click('#ia-send');
  const ms = await waitReply(n0); const t = await lastAI();
  await sleep(500); if (shot) await p.screenshot({ path: `${OUT}/${shot}.png` });
  return { ms, t };
}
// ===== 1) Varios turnos con hilo =====
let r = await enviar('Hola, me llamo Ana y tengo una perrita criolla que se llama Luna.', '01-turno-1');
ok(r.ms > 0 && r.t, `Turno 1 (${r.ms} ms): ${r.t.slice(0, 140)}`);
await sleep(1200);
r = await enviar('¿Qué le puedo dar de comer si apenas tiene dos meses?', '02-turno-2');
ok(r.ms > 0 && /cachorr|perrit|Luna|meses/i.test(r.t) && !/^\s*¡?hola/i.test(r.t), `Turno 2 sigue el hilo (cachorra, sin volver a saludar) (${r.ms} ms): ${r.t.slice(0, 160)}`);
await sleep(1200);
r = await enviar('¿Y cómo te dije que se llama ella?', '03-turno-3');
ok(/Luna/.test(r.t), `Turno 3 recuerda el nombre «Luna» (${r.ms} ms): ${r.t.slice(0, 140)}`);
await sleep(1200);
// ===== 2) Doble envío (Enter + toque) = una sola pregunta y una sola respuesta =====
const me0 = await p.$$eval('#msgs .mrow.me', x => x.length), ai0 = await p.$$eval('#msgs .bubble.ai', x => x.length), calls0 = iaCalls.filter(c => c.mode === 'chat').length;
await p.click('#ia-input'); await p.type('#ia-input', 'Gracias, ¿y cada cuánto la baño?', { delay: 5 });
await p.evaluate(() => { const ta = document.getElementById('ia-input'); ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); document.getElementById('ia-send').click(); document.getElementById('ia-send').click(); });
await waitReply(ai0); await sleep(2500);
const me1 = await p.$$eval('#msgs .mrow.me', x => x.length), ai1 = await p.$$eval('#msgs .bubble.ai', x => x.length), calls1 = iaCalls.filter(c => c.mode === 'chat').length;
ok(me1 - me0 === 1 && ai1 - ai0 === 1 && calls1 - calls0 === 1, `Doble envío: ${me1 - me0} pregunta, ${ai1 - ai0} respuesta, ${calls1 - calls0} llamada al servidor`);
const cc = iaCalls.filter(c => c.mode === 'chat');
ok(cc.at(-1).hist >= 6, `Cada pregunta lleva el hilo: la última llevó ${cc.at(-1).hist} turnos anteriores` + (cc.at(-1).learn ? ` y ${cc.at(-1).learn} para aprender` : ''));
await p.screenshot({ path: `${OUT}/04-doble-envio.png` });
// ===== 3) Una sola voz: dos 🔊 seguidos, re-dibujo, escribir y salir =====
await resetVoces();
const acts = await p.$$('#msgs .ia-act[aria-label="Escuchar"]');
await acts[0].click(); await sleep(350); await acts[acts.length - 1].click();
let t0 = Date.now(); while (Date.now() - t0 < 25000 && (await voces()).act === 0) await sleep(250);
await sleep(2500); let v = await voces();
ok(v.act === 1 && v.max === 1, `Dos «Escuchar» seguidos: suena ${v.act} voz (máximo simultáneo ${v.max})`);
await p.screenshot({ path: `${OUT}/05-una-sola-voz.png` });
await p.click('#ia-input'); await p.type('#ia-input', 'ok', { delay: 20 }); await sleep(500); v = await voces();
ok(v.act === 0, `Escribir en el chat calla la voz (activas: ${v.act})`);
await p.evaluate(() => { const ta = document.getElementById('ia-input'); ta.value = ''; ta.dispatchEvent(new Event('input')); });
await resetVoces(); await acts[acts.length - 1].click(); t0 = Date.now(); while (Date.now() - t0 < 20000 && (await voces()).act === 0) await sleep(250);
await p.evaluate(() => { location.hash = '#/'; }); await sleep(700); v = await voces(); ok(v.act === 0, `Salir del chat de IA DUNA calla la voz (activas: ${v.act})`);
await p.evaluate(() => { location.hash = '#/c/ia-duna'; }); await p.waitForSelector('#ia-input'); await sleep(3000); v = await voces();
ok(v.act === 0 && v.starts <= 1, `Al volver al chat no se repite sola (activas ${v.act}, arranques ${v.starts})`);
// ===== 4) Pregunta por voz (micrófono con grabación real) → respuesta hablada con la voz natural en la misma petición =====
await resetVoces(); const aiV = await p.$$eval('#msgs .bubble.ai', x => x.length);
await p.click('#ia-send'); await sleep(7600); await p.screenshot({ path: `${OUT}/06-grabando-pregunta.png` }); await p.click('#ia-send');
const msV = await waitReply(aiV); const tV = await lastAI();
const lastChat = iaCalls.filter(c => c.mode === 'chat').at(-1);
ok(msV > 0 && /Cartagena|calor|playa|bloqueador|protector|ropa/i.test(tV), `Pregunta por voz entendida (${msV} ms): ${tV.slice(0, 160)}`);
ok(lastChat.audio && lastChat.tts === 'mujer', `La pregunta por voz pidió la voz natural en la misma petición (tts=${lastChat.tts})`);
t0 = Date.now(); while (Date.now() - t0 < 8000 && (await voces()).act === 0) await sleep(250);
await sleep(1500); v = await voces(); const ttsCalls = iaCalls.filter(c => c.mode === 'tts' && c.at > lastChat.at).length;
ok(v.max === 1 && v.starts >= 1, `Responde hablando con UNA voz (máx. simultáneo ${v.max}, arranques ${v.starts})`);
ok(ttsCalls <= 1, `Como mucho una petición de voz aparte (extra: ${ttsCalls}; 0 = el audio llegó en la misma respuesta)`);
await p.screenshot({ path: `${OUT}/07-respuesta-hablada.png` });
// saludo holograma con voz mientras IA DUNA habla: no se monta otra voz
await p.evaluate(() => { const S = window.__duna.S; S.prefs.ia.holoVoz = true; S.prefs.sound = true; S.prefs.quiet = { on: false }; window.__duna.holo?.show?.(new Date(), { preview: true }); }); await sleep(1500); v = await voces();
ok(v.max === 1, `Saludo con voz mientras habla: sigue habiendo máx. ${v.max} voz`);
await p.evaluate(() => { window.__duna.holo?.dismiss?.(true); window.__duna.S.prefs.ia.holoVoz = false; window.__duna.voz.stop(); });
await sleep(800);
// ===== 5) Seguimiento por texto de lo que se dijo por voz =====
r = await enviar('¿Y qué lugares me recomiendas visitar allá con ella?', '08-seguimiento-de-la-voz');
ok(/Cartagena|amurallada|Getseman|Castillo|Rosario|Bocagrande|San Felipe|Bar[uú]/i.test(r.t), `El hilo incluye lo dicho por voz (Cartagena) (${r.ms} ms): ${r.t.slice(0, 160)}`);
const lc = iaCalls.filter(c => c.mode === 'chat').at(-1); ok(lc.hist >= 8, `Ventana enviada: ${lc.hist} turnos · resumen: ${lc.summary} · memoria: ${lc.mem}`);
// ===== 6) Segundo plano calla la voz =====
await resetVoces(); const a2 = await p.$$('#msgs .ia-act[aria-label="Escuchar"]'); await a2[a2.length - 1].click(); t0 = Date.now(); while (Date.now() - t0 < 20000 && (await voces()).act === 0) await sleep(250);
await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
await sleep(500); v = await voces(); ok(v.act === 0, `Ir a segundo plano calla la voz (activas ${v.act})`);
await p.evaluate(() => { delete document.hidden; delete document.visibilityState; });
// ===== 7) Ajustes › IA DUNA: lo que recuerda =====
await p.evaluate(() => { location.hash = '#/'; }); await sleep(800);
await p.evaluate(() => document.querySelector('.side-head [aria-label="Menú"]')?.click()); await sleep(300); await p.evaluate(() => [...document.querySelectorAll('button,[role=menuitem]')].find(x => /^Ajustes/.test(x.innerText.trim()))?.click()); await sleep(800);
await p.evaluate(() => [...document.querySelectorAll('.info-row')].find(b => /IA DUNA/.test(b.textContent))?.click()); await p.waitForSelector('#ia-mem', { timeout: 8000 }).catch(() => {}); await sleep(1200);
await p.evaluate(() => document.getElementById('ia-mem')?.scrollIntoView({ block: 'center' })); await sleep(300);
const memTxt = await p.evaluate(() => document.getElementById('ia-mem')?.innerText || '');
console.log('Memoria en Ajustes:', memTxt.replace(/\n/g, ' | ').slice(0, 300));
await p.screenshot({ path: `${OUT}/09-ajustes-memoria.png` });
const vozLog = await p.evaluate(() => window.__duna.voz?.registro?.() || []);
fs.writeFileSync(OUT + '/registro-voz.txt', vozLog.join('\n') + '\n\nMedidor:\n' + (await p.evaluate(() => window.__voces.log.map(x => x.join(' ')).join('\n'))));
fs.writeFileSync(OUT + '/llamadas-ia.json', JSON.stringify(iaCalls.map(c => ({ ...c, text: (c.text || '').slice(0, 80) })), null, 1));
if (globalThis.rec) await globalThis.rec.stop();
ok(errors.length === 0, 'Sin errores de JS' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await br.close(); console.log(fails ? `\n${fails} FALLAS` : '\nTODO OK'); process.exit(fails ? 1 : 0);
