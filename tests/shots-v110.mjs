// Capturas del chat y del visor (Pixel 5). Uso: node tests/shots-v110.mjs <URL> <prefijo> <carpeta>
import puppeteer, { KnownDevices } from 'puppeteer-core';
import fs from 'node:fs';
const [BASE = 'http://localhost:8088/', PRE = 'x', DIR = 'tests/out'] = process.argv.slice(2);
const U = process.env.A || 'prueba_ia_a_mwehcbaf', PEER = process.env.B || 'prueba_ia_b_mwehcbaf', PASS = process.env.PASS || 'Duna-Prueba-2026!';
const sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(DIR, { recursive: true });
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
const errors = []; p.on('pageerror', e => errors.push(e.message));
const shot = async n => { await p.screenshot({ path: `${DIR}/${PRE}-${n}.png` }); console.log('captura', `${PRE}-${n}.png`); };
await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#f-user', { visible: true });
await p.type('#f-user', U); await p.type('#f-pass', PASS); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(2500);
await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
const chatId = await p.evaluate(peer => [...window.__duna.S.chats.values()].find(c => c.type === 'direct' && window.__duna.S.profiles.get(c.other_id)?.username === peer)?.id, PEER);
await p.tap(`.chat-row[data-chat="${chatId}"]`); await p.waitForSelector('#msgs', { visible: true }); await sleep(6000);
await shot('chat');
await p.tap('#msg-input'); await p.keyboard.type('Hola! Te paso las fotos del paseo del domingo, mira la del video tambien. Despues me cuentas cual te gusta mas para imprimirla');
await sleep(500); await shot('escribiendo');
await p.evaluate(() => { const t = document.getElementById('msg-input'); t.value = ''; t.dispatchEvent(new Event('input')); t.blur(); }); await sleep(300);
await p.click('[aria-label="Adjuntar"]'); await sleep(700); await shot('adjuntar');
await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.sheet-wrap,.ctx').forEach(s => s.remove())); await sleep(300);
const media = async sel => p.evaluate(s => { const a = [...document.querySelectorAll(s)]; const el = a[a.length - 1]; if (!el) return false; el.scrollIntoView({ block: 'center' }); return true; }, sel);
if (await media('#msgs .media:not(.vid)')) { await sleep(1200); await p.evaluate(() => { const a = [...document.querySelectorAll('#msgs .media:not(.vid)')]; a[a.length - 1].click(); }); await sleep(5000); await shot('visor-foto'); }
await p.keyboard.press('Escape'); await sleep(800);
if (await media('#msgs .media.vid')) { await sleep(1200); await p.evaluate(() => { const a = [...document.querySelectorAll('#msgs .media.vid')]; a[a.length - 1].click(); }); await sleep(9000);
  await p.evaluate(() => { const v = document.querySelector('.viewer video'); if (v) { v.pause(); } document.querySelector('.mv')?.classList.remove('ui-off'); }); await sleep(400); await shot('visor-video'); }
await p.keyboard.press('Escape'); await sleep(500);
console.log('errores JS:', errors.length ? errors.join(' | ') : 'ninguno');
await br.close();
