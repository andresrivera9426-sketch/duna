// Web: enlaces de descarga (APK en Drive) → hoja de descarga (no el lector); IA DUNA predictiva en el redactor.
import puppeteer, { KnownDevices } from 'puppeteer-core';
const [BASE = 'http://localhost:8088/'] = process.argv.slice(2);
const GROUP = '037bfbfb-a345-411b-a9a2-5c417bfd0b9c';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
const errors = []; p.on('pageerror', e => errors.push(e.message));
await p.goto(BASE); await p.waitForSelector('#f-user', { visible: true });
await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(2500);
await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
await p.evaluate(id => { location.hash = '#/c/' + id; }, GROUP); await p.waitForSelector('#msg-input'); await sleep(2500);
// 1) Enlace de Drive /view de la APK
await p.evaluate(() => [...document.querySelectorAll('#msgs a[href*="/file/d/"]')].pop().click());
const sheetOk = await p.waitForSelector('.dl-sheet', { timeout: 20000 }).then(() => true, () => false);
const txt = sheetOk ? await p.$eval('.dl-sheet', e => e.innerText) : '';
console.log(JSON.stringify(txt));
ok(sheetOk && /DUNA-1\.0\.9\.apk/.test(txt), 'Drive /view de una APK → hoja "Instalar app" con el nombre real (no el lector)');
ok(/App de Android · 5[.,]9 MB/.test(txt), 'Muestra tipo y tamaño');
ok(!(await p.$('.reader')), 'No abre la página de Drive en el lector');
await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
// 2) Enlace directo
await p.evaluate(() => [...document.querySelectorAll('#msgs a[href*="usercontent"]')].pop().click());
ok(await p.waitForSelector('.dl-sheet', { timeout: 20000 }).then(() => true, () => false), 'Enlace directo de descarga → hoja de descarga');
await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
// 3) IA DUNA predictiva
await p.focus('#msg-input'); await p.keyboard.type('nos vemos mañana a las 3', { delay: 15 }); await sleep(600);
const chips = await p.$$eval('#pred-bar .chip', l => l.map(e => e.textContent));
console.log(chips);
ok(chips.some(c => /Recordar mañana 3:00/.test(c)), 'Detecta "mañana a las 3" y ofrece recordatorio');
await p.evaluate(() => { const t = document.querySelector('#msg-input'); t.value = ''; t.dispatchEvent(new Event('input')); });
await p.keyboard.type('buenas ', { delay: 15 }); await sleep(500);
const chips2 = await p.$$eval('#pred-bar .chip', l => l.map(e => e.textContent)); console.log(chips2);
ok(chips2.includes('tardes') || chips2.includes('noches'), 'Propone la siguiente palabra ("buenas" → tardes/noches)');
await p.click('#pred-bar .chip.pred'); await sleep(200);
ok(/^buenas (tardes|noches) $/.test(await p.$eval('#msg-input', e => e.value)), 'Tocar la sugerencia la escribe');
await p.evaluate(() => { const t = document.querySelector('#msg-input'); t.value = 'Hola, como'; t.selectionStart = t.selectionEnd = t.value.length; t.dispatchEvent(new Event('input')); }); await sleep(400);
const chips3 = await p.$$eval('#pred-bar .chip', l => l.map(e => e.textContent)); console.log(chips3);
ok(chips3.includes('cómo'), 'Corrige la tilde al completar ("como" → cómo)');
ok(!errors.length, 'Sin errores JS ' + errors.join(' | '));
await br.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
