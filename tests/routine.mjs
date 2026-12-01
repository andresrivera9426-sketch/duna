// IA DUNA "Tu día": rutina aprendida en el teléfono, tarjeta de la mañana, Modo descanso propuesto, ocultar por hoy y Ajustes.
// node tests/routine.mjs [URL] [carpeta-capturas]
import puppeteer, { KnownDevices } from 'puppeteer-core';
const [BASE = 'http://localhost:8088/', OUT = '/workspace/duna-entrega/capturas/v111'] = process.argv.slice(2);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
await p.emulateTimezone('America/Bogota');
const errors = []; p.on('pageerror', e => errors.push(e.message));
const iaCalls = []; p.on('request', r => { if (/functions\/v1\/ia$/.test(r.url()) && r.method() === 'POST') iaCalls.push(r.url()); });
await p.goto(BASE); await p.waitForSelector('#f-user', { visible: true });
await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(1500);
// Semilla: 5 días anteriores con uso de 6:30–6:34 a 22:45–22:41 y un recordatorio para hoy a las 23:30
await p.evaluate(() => {
  document.querySelectorAll('.sheet-wrap').forEach(s => s.remove());
  const S = window.__duna.S; const uid = S.user.id; const o = {};
  for (let i = 1; i <= 5; i++) { const d = new Date(); if (d.getHours() < 4) d.setDate(d.getDate() - 1); d.setDate(d.getDate() - i); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; o[k] = { f: 390 + i - 1, l: 1365 - i + 1 }; }
  localStorage.setItem('duna-rutina:' + uid, JSON.stringify(o));
  const at = new Date(); at.setHours(23, 30, 0, 0);
  const notas = JSON.parse(localStorage.getItem('duna-notas') || '[]').filter(n => !/\(prueba\)/.test(n.text));
  notas.unshift({ id: 'prueba-rutina', nid: 123, text: 'Llamar a la tía (prueba)', at: at.toISOString(), created: Date.now(), done: false });
  localStorage.setItem('duna-notas', JSON.stringify(notas));
  localStorage.setItem('duna-ia-today-force', '1'); localStorage.removeItem('duna-ia-today-hidden');
  S.prefs.quiet = { on: false }; S.prefs.ia = { ...(S.prefs.ia || {}), morning: true, activities: true, routine: true };
  localStorage.setItem('duna-prefs', JSON.stringify(S.prefs));
});
await p.reload(); await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 });
const t0 = Date.now();
await p.waitForSelector('.ia-today-card', { timeout: 15000 }).catch(() => {});
await p.waitForFunction(() => /máx/.test(document.querySelector('.it-wx')?.textContent || '') || /no disponible/.test(document.querySelector('.it-wx')?.textContent || ''), { timeout: 15000 }).catch(() => {});
await sleep(2500);
const card = await p.evaluate(() => document.querySelector('.ia-today-card')?.innerText || '');
console.log('tarjeta (' + (Date.now() - t0) + ' ms):\n' + card);
ok(/Buen(os días|as tardes|as noches)/.test(card) && /IA DUNA · en tu teléfono/.test(card), 'Tarjeta "Tu día" visible con saludo y sello IA DUNA');
ok(/máx -?\d+° \/ mín -?\d+°/.test(card), 'Clima con máxima y mínima');
ok(/Llamar a la tía \(prueba\)/.test(card), 'Recordatorio de hoy en la tarjeta');
ok(/chats? sin leer|al día/.test(card), 'Chats sin leer');
ok(/☔|🥤|🧥|🚶/.test(card), 'Actividad sugerida');
ok(/Modo descanso de 11:15\s?p\.\s?m\. a 6:00\s?a\.\s?m\./.test(card), 'Modo descanso propuesto 11:15 p. m. – 6:00 a. m. (rutina aprendida)');
await p.screenshot({ path: OUT + '/ia-hoy-tarjeta.png' });
await p.click('#ia-rest'); await p.waitForSelector('#quiet-start', { timeout: 10000 });
const qs = await p.evaluate(() => [document.querySelector('#quiet-start').value, document.querySelector('#quiet-end').value, /IA DUNA propone/.test(document.querySelector('.sheet')?.innerText || document.body.innerText)]);
ok(qs[0] === '23:15' && qs[1] === '06:00' && qs[2], 'Hoja Modo descanso con 23:15–06:00 propuesto por IA DUNA ' + qs.join(' '));
await p.screenshot({ path: OUT + '/ia-hoy-descanso.png' });
await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
await p.click('#ia-today-hide'); await sleep(500);
ok(!(await p.$('.ia-today-card')) && (await p.evaluate(() => !!localStorage.getItem('duna-ia-today-hidden'))), 'Ocultar por hoy');
// Ajustes › IA DUNA
await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === 'Menú'); b?.click(); });
await sleep(400); await p.evaluate(() => [...document.querySelectorAll('.menu button, [role=menuitem]')].find(b => /Ajustes/.test(b.innerText))?.click());
await sleep(1200); await p.evaluate(() => [...document.querySelectorAll('.sheet *')].find(e => e.children.length < 4 && /^IA DUNA/.test(e.innerText?.trim() || '') && e.closest('button,[role=button],.row'))?.closest('button,[role=button],.row')?.click());
await p.waitForSelector('#ia-routine-line', { timeout: 10000 }).catch(() => {});
const line = await p.evaluate(() => document.querySelector('#ia-routine-line')?.innerText || '');
console.log('Ajustes:', line);
ok(/Rutina aprendida \(5 días\): sueles empezar hacia las 6:32\s?a\.\s?m\. y dejar DUNA hacia las 10:43\s?p\.\s?m\./.test(line), 'Ajustes › IA DUNA muestra la rutina aprendida');
ok(await p.$('#ia-morning') && await p.$('#ia-activities') && await p.$('#ia-routine'), 'Interruptores de Tu día en Ajustes');
await p.evaluate(() => document.querySelector('#ia-routine-line')?.scrollIntoView({ block: 'center' })); await sleep(300);
await p.screenshot({ path: OUT + '/ia-hoy-ajustes.png' });
ok(!iaCalls.length, 'Sin llamadas a la IA del servidor (todo en el teléfono) · ' + iaCalls.length);
ok(!errors.length, 'Sin errores JS ' + errors.join(' | '));
// limpieza de la semilla (solo datos locales de la cuenta de prueba)
await p.evaluate(() => { localStorage.removeItem('duna-ia-today-force'); localStorage.setItem('duna-notas', JSON.stringify(JSON.parse(localStorage.getItem('duna-notas') || '[]').filter(n => n.id !== 'prueba-rutina'))); });
await br.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
