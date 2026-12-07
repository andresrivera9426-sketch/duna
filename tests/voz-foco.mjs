// Foco de audio: una nota de voz calla la voz de IA DUNA y la voz de IA DUNA pausa la nota (nunca dos a la vez).
import puppeteer, { KnownDevices } from 'puppeteer-core';
const URL_ = process.argv[2] || 'http://localhost:8098/'; const OUT = process.argv[3] || '/workspace/duna-entrega/capturas/v121-ia';
const sleep = ms => new Promise(r => setTimeout(r, ms)); let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + new URL('./fixtures/pregunta-voz.wav', import.meta.url).pathname] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
await p.evaluateOnNewDocument(() => {
  const v = window.__voces = { act: new Set(), max: 0 }; const mark = (id, on) => { on ? v.act.add(id) : v.act.delete(id); v.max = Math.max(v.max, v.act.size); };
  const P = HTMLMediaElement.prototype, op = P.play; P.play = function () { if (!this.__w) { this.__w = Math.random().toString(36).slice(2, 6); this.addEventListener('playing', () => mark(this.__w, true)); for (const e of ['pause', 'ended', 'emptied', 'error']) this.addEventListener(e, () => mark(this.__w, false)); } return op.apply(this, arguments); };
});
await p.goto(URL_, { waitUntil: 'networkidle2' });
if (await p.$('#f-user')) { await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit'); }
await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 }); await sleep(2000);
await p.evaluate(() => { document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()); window.__duna.holo?.dismiss?.(true); const S = window.__duna.S; S.prefs.iaOk = S.prefs.iaOk2 = true; });
// chat directo con la cuenta de prueba Beto IA (prueba_ia_b_*): si no tiene nota de voz, se graba una (micrófono simulado)
const id = await p.evaluate(() => { const S = window.__duna.S; const c = [...S.chats.values()].find(c => c.type === 'direct' && S.profiles.get(c.other_id)?.username?.startsWith('prueba_')); return c?.id; });
if (!id) { console.log('No hay chat directo con una cuenta de prueba'); await br.close(); process.exit(2); }
await p.evaluate(() => { location.hash = '#/c/ia-duna'; }); await p.waitForFunction(() => window.__duna.voz?.decir, { timeout: 15000 });
await p.evaluate(id => { location.hash = '#/c/' + id; }, id); await sleep(3000);
if (!(await p.$('.aplayer .aplay'))) { await p.click('#send-btn'); await p.waitForSelector('#rec-send', { timeout: 8000 }); await sleep(6000); await p.click('#rec-send'); await p.waitForSelector('.aplayer .aplay', { timeout: 30000 }); await sleep(2500); }
const vs = () => p.evaluate(() => ({ act: window.__voces.act.size, max: window.__voces.max, ia: window.__duna.voz.ahora().hablando }));
// 1) IA habla → toco una nota de voz → la IA se calla
await p.evaluate(() => { window.__voces.max = 0; window.__duna.voz.decir('Hola, soy IA DUNA. Esta es una lectura larga para probar que nunca suenan dos voces al mismo tiempo dentro de DUNA, aunque toques una nota de voz.'); });
let t0 = Date.now(); while (Date.now() - t0 < 25000 && (await vs()).act === 0) await sleep(250); await sleep(800);
await p.evaluate(() => [...document.querySelectorAll('.aplayer .aplay')].pop().click()); await sleep(2500);
let v = await vs(); ok(v.act === 1 && !v.ia, `Nota de voz mientras habla la IA: la IA se calla y suena solo la nota (activas ${v.act}, IA hablando: ${v.ia})`);
await p.screenshot({ path: OUT + '/10-nota-de-voz-calla-ia.png' });
// 2) nota sonando → IA habla → la nota se pausa
await p.evaluate(() => { window.__voces.max = 1; window.__duna.voz.decir('Ahora hablo yo y la nota de voz se pausa.'); }); t0 = Date.now(); while (Date.now() - t0 < 25000 && !(await vs()).ia) await sleep(250); await sleep(2000);
v = await vs(); ok(v.act <= 1 && v.max <= 1 + 0, `IA habla con una nota sonando: la nota se pausa (activas ${v.act}, máx ${v.max})`);
await br.close(); console.log(fails ? `\n${fails} FALLAS` : '\nTODO OK'); process.exit(fails ? 1 : 0);
