// E2E de DUNA Clima dentro de DUNA (móvil Pixel 5): la mini app «Clima» importa la extensión publicada
// (https://andresrivera9426-sketch.github.io/duna-clima/clima-app.js), le pasa el host de DUNA y la muestra dentro de la app.
// Uso: DUNA_TEST_USER=… DUNA_TEST_PASS=… node tests/clima-extension.mjs http://localhost:8089/
import puppeteer, { KnownDevices } from 'puppeteer-core';
const BASE = process.argv[2] || 'http://localhost:8089/', OUT = process.env.OUT || '/workspace/duna-clima-capturas/en-duna-';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
let popups = 0; br.on('targetcreated', t => { if (t.type() === 'page') popups++; });
const ctx = br.defaultBrowserContext(); await ctx.overridePermissions(new URL(BASE).origin, ['geolocation']);
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']); await p.setGeolocation({ latitude: 1.1522, longitude: -76.6526 }); popups = 0;
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(BASE, { waitUntil: 'networkidle2' }); await p.type('#f-user', process.env.DUNA_TEST_USER); await p.type('#f-pass', process.env.DUNA_TEST_PASS); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]', { timeout: 60000 }); await sleep(1000);
await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(x => x.remove()));
await p.tap('.tabs [data-nav="discover"]'); await sleep(1200);
await p.evaluate(() => document.querySelector('.modules [data-tab="apps"]')?.scrollIntoView({ inline: 'center' })); await p.tap('.modules [data-tab="apps"]');
await p.waitForSelector('.ma[data-app="clima"]', { timeout: 20000 });
ok(/DUNA Clima/.test(await p.$eval('.ma[data-app="clima"]', e => e.textContent)), 'Mosaico «DUNA Clima» en Mini apps');
await p.screenshot({ path: OUT + 'miniapps.png' });
await p.evaluate(() => document.querySelector('.ma[data-app="clima"]').click());
const t0 = Date.now(); await p.waitForFunction(() => document.querySelector('.reader.rd-app .dc-temp') && document.querySelectorAll('.reader.rd-app .dc-d').length && document.querySelector('.dc-int .dc-tag'), { timeout: 60000 }).catch(() => {}); console.log('carga del clima:', Date.now() - t0, 'ms'); await sleep(1000);
const info = await p.evaluate(() => ({ temp: document.querySelector('.dc-temp')?.textContent, place: document.querySelector('.dc-place b')?.textContent, days: document.querySelectorAll('.dc-d').length, tag: document.querySelector('.dc-int .dc-tag')?.textContent, rem: document.querySelectorAll('[data-a=remind]').length }));
ok(info.temp && info.days >= 14, `Extensión cargada dentro de DUNA: ${info.place} ${info.temp}, ${info.days} días`);
ok(info.tag === 'Dentro de DUNA', 'Usa el host de DUNA (no el de la web)');
await p.screenshot({ path: OUT + 'clima.png' });
if (info.rem) {
  const before = await p.evaluate(() => (JSON.parse(localStorage.getItem('duna-notas')) || []).length);
  await p.evaluate(() => document.querySelector('[data-a=remind]').click()); await sleep(800);
  const after = await p.evaluate(() => JSON.parse(localStorage.getItem('duna-notas')) || []);
  ok(after.length === before + 1 && after[0].at, 'Recordatorio sugerido → Notas y recordatorios de DUNA (con hora)');
  await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('duna-notas')) || []; l.shift(); localStorage.setItem('duna-notas', JSON.stringify(l)); }); // deja las notas como estaban
}
await p.evaluate(() => document.querySelector('[data-a=ai]').scrollIntoView({ block: 'center' })); await p.evaluate(() => document.querySelector('[data-a=ai]').click()); await sleep(800);
const consent = await p.evaluate(() => { const b = [...document.querySelectorAll('.sheet-wrap button, .dialog button, [role=dialog] button')].find(x => /entendido|acept|continuar/i.test(x.textContent)); if (b) { b.click(); return true; } return false; });
await p.waitForFunction(() => { const o = document.querySelector('.dc-ai-out'); return o && !o.querySelector('.dc-dots') && o.textContent.length > 30; }, { timeout: 90000 }).catch(() => {});
const ai = await p.$eval('.dc-ai-out', e => e.innerText).catch(() => '');
ok(/•|franja|a\. ?m\.|p\. ?m\.|:00/i.test(ai), `Plan con IA DUNA (función ia, modo chat${consent ? ', tras el consentimiento de DUNA' : ''}): ${ai.replace(/\s+/g, ' ').slice(0, 120)}…`);
await (await p.$('.dc-plan')).screenshot({ path: OUT + 'plan-ia.png' });
await p.evaluate(() => document.querySelector('[data-a=shop]').click()); await sleep(2500);
ok(await p.evaluate(() => !!document.querySelector('.reader iframe[src*="distripostobon"]')), 'DistriPostobon se abre dentro de DUNA');
await p.screenshot({ path: OUT + 'distripostobon.png' });
ok(popups === 0, 'Sin pestañas nuevas');
ok(!errs.length, 'Sin errores JS ' + (errs.length ? errs.slice(0, 3).join(' | ') : ''));
await br.close(); process.exit(fails ? 1 : 0);
