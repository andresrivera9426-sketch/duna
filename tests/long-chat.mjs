// Rendimiento con un chat largo (grupo de prueba "Prueba rendimiento", ~600 mensajes). Pixel 5 · CPU 4x.
// Uso: node tests/long-chat.mjs <URL> <etiqueta> [salida.json]
import puppeteer, { KnownDevices } from 'puppeteer-core';
import fs from 'node:fs';
const [BASE = 'http://localhost:8088/', TAG = '', OUT] = process.argv.slice(2);
const U = 'prueba_ia_a_mwehcbaf', PASS = 'Duna-Prueba-2026!';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--enable-precise-memory-info'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
const cdp = await p.createCDPSession(); await cdp.send('Performance.enable');
const errors = []; p.on('pageerror', e => errors.push(e.message));
await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#f-user', { visible: true });
await p.type('#f-user', U); await p.type('#f-pass', PASS); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(3000);
await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
const gid = await p.evaluate(() => [...window.__duna.S.chats.values()].find(c => c.title === 'Prueba rendimiento')?.id);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
const t0 = Date.now(); await p.evaluate(id => document.querySelector(`.chat-row[data-chat="${id}"]`).click(), gid);
await p.waitForFunction(() => document.querySelectorAll('#msgs .mrow').length > 20, { timeout: 30000 }); const tOpen = Date.now() - t0;
await sleep(1500);
// Cargar todo el historial subiendo
for (let k = 0; k < 40; k++) { const more = await p.evaluate(id => { const l = document.getElementById('msgs'); l.scrollTop = 0; l.dispatchEvent(new Event('scroll')); return window.__duna.S.more.get(id); }, gid); await sleep(700); if (!more) break; }
await sleep(1500);
const loaded = await p.evaluate(id => (window.__duna.S.msgs.get(id) || []).length, gid);
await p.evaluate(() => { const l = document.getElementById('msgs'); l.scrollTop = l.scrollHeight; }); await sleep(800);
const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
// Desplazamiento de abajo hacia arriba, 60 px por cuadro
const frames = await p.evaluate(() => new Promise(res => { const l = document.getElementById('msgs'); const ts = []; let last = performance.now(); const step = () => { const now = performance.now(); ts.push(now - last); last = now; l.scrollTop -= 60; if (l.scrollTop > 0 && ts.length < 1500) requestAnimationFrame(step); else res(ts.slice(1)); }; requestAnimationFrame(step); }));
const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
const sorted = [...frames].sort((a, b) => a - b), q = x => +sorted[Math.floor(sorted.length * x)].toFixed(1);
// Redibujar al llegar un mensaje (renderMsgs completo): se fuerza con un evento de rerender
const tRe = await p.evaluate(async () => { const S = window.__duna.S; const arr = S.msgs.get(S.current); const m = arr[arr.length - 1]; const t = performance.now(); m.body = m.body + ' '; window.dispatchEvent(new Event('duna-rerender-test')); return performance.now() - t; });
const dom = await p.evaluate(() => ({ nodos_total: document.getElementsByTagName('*').length, filas: document.querySelectorAll('#msgs .mrow').length, heapMB: +(performance.memory?.usedJSHeapSize / 1048576).toFixed(1) }));
const out = { tag: TAG, perfil: 'Pixel 5 · CPU 4x', mensajes_cargados: loaded, t_abrir_ms: tOpen, ...dom,
  scroll: { cuadros: frames.length, mediana_ms: q(0.5), p95_ms: q(0.95), lentos_50ms: frames.filter(f => f > 50).length,
    layout_ms: Math.round((m1.LayoutDuration - m0.LayoutDuration) * 1000), estilo_ms: Math.round((m1.RecalcStyleDuration - m0.RecalcStyleDuration) * 1000), script_ms: Math.round((m1.ScriptDuration - m0.ScriptDuration) * 1000) }, errores: errors };
console.log(JSON.stringify(out, null, 1)); if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
await br.close();
