// Video y capturas del avatar de MATI (ánimos, pensando, hablando). Requiere el arnés /tmp/mt/demo.html servido en :8122 (ver tests/mati-ui.mjs).
import puppeteer from 'puppeteer-core';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
const p = await br.newPage(); await p.setViewport({ width: 720, height: 600 });
await p.goto('http://localhost:8122/demo.html'); await p.waitForFunction(() => window.av);
const OUT = '/workspace/duna-entrega/capturas/v121-mati';
const rec = await p.screencast({ path: OUT + '/avatar-mati-demo.webm' });
const step = async (lab, fn, ms) => { await p.evaluate((lab, fn) => { setLab(lab); av.forEach(a => new Function('a', fn)(a)); }, lab, fn); await new Promise(r => setTimeout(r, ms)); };
await step('tierna · respirando y parpadeando', "a.setMood('tierna')", 3500);
await step('alegre', "a.setMood('alegre'); a.pulse()", 2500);
await step('divertida', "a.setMood('divertida')", 2500);
await step('atenta (modo Amigo)', "a.setMood('atenta')", 2500);
await step('pensando…', "a.setThinking(true); a.setMood('pensativa')", 3000);
await step('preocupada (te escucha)', "a.setThinking(false); a.setMood('preocupada')", 2800);
await step('hablando (voz única de DUNA)', "a.setMood('tierna'); a.setSpeaking(true)", 3500);
await step('tierna', "a.setSpeaking(false)", 2000);
await rec.stop();
for (const [i, m] of ['tierna', 'alegre', 'divertida', 'atenta', 'pensativa', 'preocupada'].entries()) { await p.evaluate(m => { setLab(m); av.forEach(a => { a.setThinking(false); a.setMood(m); }); }, m); await new Promise(r => setTimeout(r, 1600)); await p.screenshot({ path: `${OUT}/avatar-${i + 1}-${m}.png` }); }
await br.close(); console.log('ok');
