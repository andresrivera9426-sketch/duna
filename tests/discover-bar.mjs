// Descubrir: al tocar una sección al final de la barra, la barra no vuelve al inicio y la sección elegida queda a la vista.
import puppeteer, { KnownDevices } from 'puppeteer-core';
const [BASE = 'http://localhost:8088/'] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
await p.goto(BASE); await p.waitForSelector('#f-user', { visible: true });
await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(2000);
await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
await p.evaluate(() => document.querySelector('.tab[data-tab="discover"], [data-tab="discover"]')?.click()); await p.waitForSelector('.modules'); await sleep(800);
const mods = await p.$$eval('.modules .mod[data-tab]', l => l.map(b => b.dataset.tab));
for (const id of mods.slice(-3)) {
  await p.evaluate(id => { const bar = document.querySelector('.modules'); const b = bar.querySelector(`[data-tab="${id}"]`); bar.scrollLeft = bar.scrollWidth; b.click(); }, id);
  await sleep(900);
  const st = await p.evaluate(id => { const bar = document.querySelector('.modules'); const b = bar.querySelector('.mod.on'); const r = b.getBoundingClientRect(), rb = bar.getBoundingClientRect(); return { left: bar.scrollLeft, on: b.dataset.tab, visible: r.left >= rb.left - 1 && r.right <= rb.right + 1 }; }, id);
  ok(st.on === id && st.left > 0 && st.visible, `Sección "${id}": barra en ${Math.round(st.left)} px y la elegida a la vista`);
}
await p.screenshot({ path: '/workspace/duna-entrega/capturas/v111/descubrir-barra.png' });
await br.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
