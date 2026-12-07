// Rendimiento de los efectos con CPU 4× más lenta (simula un Android modesto). node tests/fx-perf.mjs [URL]
import puppeteer, { KnownDevices } from 'puppeteer-core';
const URL = process.argv[2] || 'http://localhost:8088/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
await p.goto(URL, { waitUntil: 'networkidle2' }); await p.waitForSelector('#f-user'); await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 }); await sleep(1500); await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(x => x.remove()));
const direct = await p.evaluate(() => [...window.__duna.S.chats.values()].find(c => c.type === 'direct' && c.other_id)?.id);
await p.evaluate(id => { location.hash = '#/c/' + id; }, direct); await p.waitForSelector('#msg-input'); await sleep(1500);
await p.evaluate(() => { const S = window.__duna.S; S.prefs.fx = { ...(S.prefs.fx || {}), snd: false, vib: false }; });
const c = await p.createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
const ids = ['confetti', 'fireworks', 'hearts', 'fire', 'lightning', 'butterflies', 'leaves', 'shake', 'stars', 'bubbles', 'notes', 'neon', 'snow', 'smoke', 'cheers', 'sob', 'coins', 'laugh', 'mindblown', 'kiss', 'sleep', 'rain', 'party', 'rage'];
const rows = [];
for (const id of ids) {
  await p.evaluate(() => { window.__fr = []; let l = performance.now(); const f = t => { window.__fr.push(t - l); l = t; if (window.__run) requestAnimationFrame(f); }; window.__run = true; requestAnimationFrame(f); });
  await p.evaluate(i => window.__duna.playFx(i, { from: 'preview' }), id); await sleep(5600);
  const r = await p.evaluate(() => { window.__run = false; const a = window.__fr.slice(5).sort((x, y) => x - y); const avg = a.reduce((s, x) => s + x, 0) / a.length; return { avg, p95: a[Math.floor(a.length * .95)], n: a.length, on: getComputedStyle(document.querySelector('.fx-canvas')).display !== 'none' }; });
  rows.push([id, r]); console.log(`${id.padEnd(12)} frame medio ${r.avg.toFixed(1)} ms (${(1000 / r.avg).toFixed(0)} fps) · p95 ${r.p95.toFixed(1)} ms · canvas apagado al final: ${!r.on}`);
}
ok(rows.every(([, r]) => !r.on), 'Todos los efectos se detienen solos (canvas oculto a los ~5,6 s)');
ok(rows.every(([, r]) => r.p95 < 50), 'Con CPU 4× más lenta ningún efecto supera 50 ms por cuadro en el percentil 95');
await br.close(); process.exit(fails ? 1 : 0);
