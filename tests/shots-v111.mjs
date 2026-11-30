// Capturas v1.1.1 (móvil 390x844, claro y oscuro): lista, chat con documento, IA, Ajustes, Descubrir. Uso: node tests/shots-v111.mjs <URL> <prefijo> <carpeta>
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const [BASE = 'http://localhost:8088/', PRE = 'x', DIR = 'tests/out/v111'] = process.argv.slice(2);
const U = 'prueba_ia_a_mwehcbaf', PASS = 'Duna-Prueba-2026!', GROUP = '037bfbfb-a345-411b-a9a2-5c417bfd0b9c';
const sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(DIR, { recursive: true });
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const errors = [];
for (const theme of ['light', 'dark']) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }]);
  p.on('pageerror', e => errors.push(e.message));
  const shot = async n => { await sleep(400); await p.screenshot({ path: `${DIR}/${PRE}-${theme}-${n}.png` }); };
  await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#f-user', { visible: true });
  if (theme === 'light') await shot('0-ingreso');
  await p.type('#f-user', U); await p.type('#f-pass', PASS); await p.click('#f-submit');
  await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(3500);
  await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(x => x.remove()));
  await shot('1-chats');
  await p.evaluate(id => { location.hash = '#/c/' + id; }, GROUP); await p.waitForSelector('#msgs', { visible: true }); await sleep(3500);
  if (process.env.SEED_DOC && theme === 'light' && !(await p.$('#msgs .doc'))) {
    const fc = p.waitForFileChooser(); await p.click('[aria-label="Adjuntar"]'); await sleep(400);
    await p.evaluate(() => [...document.querySelectorAll('.ctx-item, .att-item')].find(b => /Documento/.test(b.textContent))?.click());
    await (await fc).accept([new URL('./fixtures/documento-prueba.pdf', import.meta.url).pathname]); await p.waitForSelector('#att-send'); await p.click('#att-send'); await sleep(6000);
  }
  await p.evaluate(() => { const l = document.getElementById('msgs'); l.scrollTop = l.scrollHeight; }); await sleep(800);
  await shot('2-chat');
  await p.tap('#msg-input'); await p.keyboard.type('mañana nos vemos a las'); await sleep(900); await shot('3-escribiendo');
  await p.evaluate(() => { const t = document.getElementById('msg-input'); t.value = ''; t.dispatchEvent(new Event('input')); t.blur(); });
  await p.evaluate(() => { location.hash = '#/c/ia-duna'; }); await sleep(2500); await shot('4-ia');
  await p.evaluate(() => { location.hash = ''; }); await sleep(800);
  await p.evaluate(() => { history.replaceState(null, '', location.pathname); window.dispatchEvent(new PopStateEvent('popstate')); }); await sleep(800);
  await p.evaluate(() => [...document.querySelectorAll('[data-nav="discover"]')][0]?.click()); await sleep(2500); await shot('5-descubrir');
  await p.evaluate(() => [...document.querySelectorAll('[data-nav="chats"]')][0]?.click()); await sleep(600);
  await p.evaluate(() => (document.querySelector('.rail-btn[title=Ajustes]') || document.querySelector('[aria-label="Ajustes"]'))?.click()); await sleep(1800); await shot('6-ajustes');
  await ctx.close();
}
console.log('errores JS:', errors.length ? errors.join(' | ') : 'ninguno');
await br.close();
