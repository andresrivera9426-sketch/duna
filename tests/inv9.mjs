// INV-9: acento, fondo con foto, dibujo, stickers propios, emojis, DUNA Pay (accesos + registro) y nuevas mini apps.
// Usa solo las cuentas de prueba (chat directo prueba_ia_a ↔ prueba_ia_b). node tests/inv9.mjs [URL] [capturas]
import puppeteer, { KnownDevices } from 'puppeteer-core';
import fs from 'node:fs';
const [BASE = 'http://localhost:8088/', OUT = '/workspace/duna-entrega/capturas/v112'] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const CHAT = '6f82ee8c-b938-40d4-96f8-357b5268be5e', IMG = '/workspace/duna-entrega/capturas/v112/cine-portada.png';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
const errors = []; p.on('pageerror', e => errors.push(e.message));
const clickText = (sel, txt) => p.evaluate((s, t) => { const b = [...document.querySelectorAll(s)].find(x => x.textContent.includes(t) || x.getAttribute('aria-label') === t || x.title === t); b?.click(); return !!b; }, sel, txt);
const closeSheets = () => p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
const scribble = async (sel) => { const r = await (await p.$(sel)).boundingBox(); for (const [a, b] of [[0.2, 0.3], [0.5, 0.6], [0.8, 0.35]]) { await p.mouse.move(r.x + r.width * 0.2, r.y + r.height * 0.5); await p.mouse.down(); await p.mouse.move(r.x + r.width * a, r.y + r.height * b, { steps: 8 }); await p.mouse.move(r.x + r.width * 0.75, r.y + r.height * 0.75, { steps: 8 }); await p.mouse.up(); } };
const lastMsg = () => p.evaluate(id => { const l = window.__duna.S.msgs.get(id) || []; const m = l[l.length - 1]; return m && { id: m.id, kind: m.kind, src: m.media?.src, mime: m.media?.mime, pending: !!m._pending, failed: !!m._failed }; }, CHAT);
const waitSent = async (src) => { for (let i = 0; i < 60; i++) { const m = await lastMsg(); if (m && m.src === src && !m.pending) return m; if (m?.failed) return m; await sleep(500); } return lastMsg(); };

await p.goto(BASE); await p.waitForSelector('#f-user', { visible: true });
await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(1200); await closeSheets();
const prefs0 = await p.evaluate(() => localStorage.getItem('duna-prefs'));

// 1) Color de acento
await p.evaluate(() => (document.querySelector('.rail-btn[title="Ajustes"]') || document.querySelector('.side-head [aria-label="Menú"]'))?.click()); await sleep(400);
if (!(await p.$('.sheet .info-row'))) { await clickText('.ctx button, .menu button, [role=menuitem]', 'Ajustes'); await sleep(800); }
ok(await clickText('.info-row', 'Tema, color'), 'Ajustes › Chats abre');
await p.waitForSelector('.acc[data-acc="oceano"]', { timeout: 8000 });
const n = await p.$$eval('.acc', b => b.length);
await p.click('.acc[data-acc="oceano"]'); await sleep(300);
const brand = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--brand').trim());
ok(n === 7 && /^#1F6FB2$/i.test(brand), `Acento: ${n} colores sin morado; «Océano» aplica --brand ${brand}`);
await p.screenshot({ path: OUT + '/inv9-acento.png' });
// 2) Fondo con foto (predeterminado)
const [fc] = await Promise.all([p.waitForFileChooser({ timeout: 8000 }), (async () => { await clickText('.sheet-wrap button', 'Fondo de pantalla predeterminado'); await p.waitForSelector('#wp-photo', { timeout: 5000 }); await sleep(300); await p.click('#wp-photo'); })()]);
await fc.accept([IMG]); await sleep(1500);
const wp = await p.evaluate(() => ({ pref: window.__duna.S.prefs.wallpaper, img: (localStorage.getItem('duna-wpimg:def') || '').slice(0, 23), kb: Math.round((localStorage.getItem('duna-wpimg:def') || '').length / 1024) }));
ok(wp.pref === 'foto' && wp.img.startsWith('data:image/jpeg'), `Fondo con foto guardado en el teléfono (${wp.kb} KB)`);
await closeSheets();
await p.evaluate(id => { location.hash = '#/c/' + id; }, CHAT);
await p.waitForSelector('#conv .composer, #conv textarea', { timeout: 20000 }); await sleep(1500);
const bg = await p.evaluate(id => { const v = document.getElementById('conv'); return { own: window.__duna.S.chats.get(id)?.wallpaper, cls: v.className, bg: v.style.backgroundImage.slice(0, 90) }; }, CHAT); console.log('  ', JSON.stringify(bg));
ok(/wp-foto/.test(bg.cls) && /url\("data:image\/jpeg/.test(bg.bg), 'El chat muestra la foto de fondo');
await p.screenshot({ path: OUT + '/inv9-fondo-foto.png' });
// 3) Dibujo → se envía como imagen
await p.evaluate(() => document.querySelector('[aria-label="Adjuntar"]').click()); await p.waitForSelector('.att-item.c9', { timeout: 5000 }); await p.click('.att-item.c9');
await p.waitForSelector('.draw-cv', { timeout: 5000 }); await sleep(400);
await p.click('.draw-c[aria-label="Color #E5484D"]'); await scribble('.draw-cv');
await p.screenshot({ path: OUT + '/inv9-dibujo.png' });
await p.click('#draw-send'); await p.waitForSelector('#att-send', { timeout: 8000 }); await sleep(400); await p.click('#att-send');
const d = await waitSent('dibujo');
ok(d?.kind === 'image' && d.src === 'dibujo' && !d.pending && !d.failed, `Dibujo enviado como imagen (${d?.mime})`);
// 4) Stickers: catálogo, emojis nuevos, sticker dibujado y sticker con foto
await p.click('#composer .emoji-btn'); await sleep(300);
const emo = await p.evaluate(() => [...document.querySelectorAll('.ep-body h4')].map(x => x.textContent));
ok(emo.includes('Banderas') && emo.includes('Nuevos'), 'Emojis: categorías «Nuevos» y «Banderas»');
await clickText('.ep-tabs button', 'Stickers'); await p.waitForSelector('#stk-draw', { timeout: 5000 });
const sc = await p.evaluate(() => document.querySelectorAll('.ep-body .sg:not(.my-stk) img').length);
ok(sc === 20, `Stickers DUNA: ${sc}`);
await p.screenshot({ path: OUT + '/inv9-stickers.png' });
await p.click('#stk-draw'); await p.waitForSelector('.draw-cv.sq', { timeout: 5000 }); await sleep(300);
await p.click('.draw-c[aria-label="Color #1F6FB2"]'); await scribble('.draw-cv.sq'); await p.click('#draw-send');
const s1 = await waitSent('sticker');
const mine1 = await p.evaluate(() => JSON.parse(localStorage.getItem('duna-mystk') || '[]').length);
ok(s1?.src === 'sticker' && s1.kind === 'image' && !s1.failed && mine1 >= 1, `Sticker dibujado: guardado (${mine1}) y enviado (${s1?.mime})`);
await p.click('#composer .emoji-btn'); await sleep(200); if (!(await p.$('#stk-new'))) { await clickText('.ep-tabs button', 'Stickers'); await p.waitForSelector('#stk-new'); }
const [fc2] = await Promise.all([p.waitForFileChooser({ timeout: 8000 }), p.click('#stk-new')]);
await fc2.accept([IMG]); await p.waitForSelector('.stk-make input[type=text]', { timeout: 8000 });
await p.type('.stk-make input[type=text]', 'Bacano'); await sleep(300);
await p.screenshot({ path: OUT + '/inv9-sticker-foto.png' });
const before = (await lastMsg())?.id; await p.click('#stk-send');
let s2; for (let i = 0; i < 60; i++) { s2 = await lastMsg(); if (s2 && s2.id !== before && s2.src === 'sticker' && !s2.pending) break; await sleep(500); }
const mine2 = await p.evaluate(() => JSON.parse(localStorage.getItem('duna-mystk') || '[]').length);
ok(s2?.id !== before && s2?.src === 'sticker' && !s2.failed && mine2 === mine1 + 1, `Sticker con foto y texto: guardado (${mine2}) y enviado`);
await sleep(1500); await p.screenshot({ path: OUT + '/inv9-chat-enviados.png' });
// 5) DUNA Pay
await p.evaluate(() => { history.back(); }); await sleep(600);
await p.evaluate(() => window.__duna.setTab('pay')); await p.waitForSelector('.pay-app', { timeout: 10000 });
const apps = await p.$$eval('.pay-app', b => b.map(x => x.dataset.pkg));
ok(apps.length === 9 && apps.includes('com.nequi.MobileApp') && apps.includes('com.davivienda.daviplataapp'), `DUNA Pay: ${apps.length} accesos (Nequi, DaviPlata, Bancolombia…)`);
await p.evaluate(() => localStorage.removeItem('duna-pay-log'));
await p.evaluate(() => window.__duna.setTab('apps')); await sleep(300); await p.evaluate(() => window.__duna.setTab('pay')); await p.waitForSelector('#pay-add');
await clickText('.pay-kinds .chip', 'Pagué'); await p.type('#pay-who', 'Tienda (prueba)'); await p.type('#pay-amount', '25000'); await p.select('#pay-app', 'nequi'); await p.click('#pay-add'); await sleep(200);
await clickText('.pay-kinds .chip', 'Pedí'); await p.type('#pay-who', 'Prueba B'); await p.type('#pay-amount', '12000'); await p.click('#pay-add'); await sleep(200);
const sum1 = await p.$eval('#pay-sum', e => e.innerText.replace(/\s+/g, ' '));
await clickText('.pay-row button', 'Marcar recibido'); await sleep(200);
const sum2 = await p.$eval('#pay-sum', e => e.innerText.replace(/\s+/g, ' '));
console.log('  ', sum1, '→', sum2);
ok(/Pagué este mes \$25\.000/.test(sum1) && /Me deben.*\$12\.000/.test(sum1) && /Recibí este mes \$12\.000/.test(sum2) && /Me deben.*\$0/.test(sum2), 'Registro pedí / pagué / recibí con totales del mes');
const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('duna-pay-log')).length);
ok(stored === 3, 'Registro guardado solo en el teléfono (localStorage), 3 movimientos');
await p.screenshot({ path: OUT + '/inv9-pay.png', fullPage: false });
const popP = new Promise(r => br.once('targetcreated', t => r(t)));
await p.click('.pay-app[data-pkg="com.nequi.MobileApp"]');
const pop = await Promise.race([popP, sleep(5000).then(() => null)]);
const popUrl = pop?.url() || '';
ok(/play\.google\.com\/store\/apps\/details\?id=com\.nequi\.MobileApp/.test(popUrl), 'Web/APK anterior: el acceso abre la ficha de Play Store · ' + popUrl.slice(0, 70));
if (pop) { const pg = await pop.page().catch(() => null); await pg?.close().catch(() => {}); }
const noPayNet = await p.evaluate(() => performance.getEntriesByType('resource').filter(r => /pay|wompi|payu|stripe|mercadopago\.com\/api/i.test(r.name) && !/apps\/pay|pay-/.test(r.name)).map(r => r.name));
ok(!noPayNet.length, 'DUNA Pay no llama a pasarelas de pago ' + noPayNet.join(' '));
// 6) Mini apps nuevas
await p.evaluate(() => window.__duna.setTab('apps')); await p.waitForSelector('.ma[data-app]');
const tiles = await p.$$eval('.ma[data-app]', b => b.map(x => x.dataset.app));
ok(['pay', 'traductor', 'dividir', 'compras', 'reloj'].every(x => tiles.includes(x)), 'Mini apps: DUNA Pay, Traductor, Dividir cuenta, Lista de compras, Reloj');
await p.screenshot({ path: OUT + '/inv9-miniapps.png' });
const back = () => p.evaluate(() => { const b = [...document.querySelectorAll('.app-layer .rd-head .icon-btn, .reader .rd-head .icon-btn')].pop(); b?.click(); });
await p.click('.ma[data-app="traductor"]'); await p.waitForSelector('#tr-in', { timeout: 10000 }); await p.type('#tr-in', 'Buenos días, ¿cómo estás?');
await p.waitForSelector('#tr-out .tr-txt, #tr-out p.muted', { timeout: 20000 }).catch(() => {});
const tr = await p.$eval('#tr-out', e => e.innerText.trim());
ok(/good morning,? how are you/i.test(tr), 'Traductor (MyMemory): ' + tr.split('\n')[0].slice(0, 60));
await p.screenshot({ path: OUT + '/inv9-traductor.png' }); await back(); await sleep(500);
await p.click('.ma[data-app="dividir"]'); await p.waitForSelector('#dv-total', { timeout: 10000 });
await p.type('#dv-total', '100000'); await p.$eval('#dv-n', e => { e.value = 3; e.dispatchEvent(new Event('input')); }); await sleep(200);
const dv = await p.$eval('#dv-out', e => e.innerText);
ok(/\$36\.700 por persona/.test(dv), 'Dividir cuenta: $100.000 + 10% entre 3 = $36.700 c/u (redondeado)');
await back(); await sleep(500);
await p.click('.ma[data-app="compras"]'); await p.waitForSelector('#cp-in', { timeout: 10000 });
await p.evaluate(() => localStorage.removeItem('duna-compras'));
await p.type('#cp-in', 'Arroz (prueba)'); await p.click('#cp-add'); await sleep(200);
ok((await p.$$eval('#cp-list li', l => l.map(x => x.innerText))).some(x => /Arroz/.test(x)), 'Lista de compras guarda el producto');
await back(); await sleep(500);
await p.click('.ma[data-app="reloj"]'); await p.waitForSelector('.rl-cities div', { timeout: 10000 });
ok((await p.$$eval('.rl-cities div', l => l.length)) === 7, 'Reloj: cronómetro, temporizador y 7 ciudades');
await back(); await sleep(400);
// 7) Modo oscuro con acento
await p.evaluate(p0 => { const S = window.__duna.S; S.prefs.theme = 'dark'; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); }, null);
await p.reload(); await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 }); await sleep(1200); await closeSheets();
const dk = await p.evaluate(() => ({ t: document.documentElement.dataset.theme, b: getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() }));
ok(dk.t === 'dark' && /#1F6FB2/i.test(dk.b), 'El acento se mantiene en modo oscuro tras recargar');
await p.screenshot({ path: OUT + '/inv9-oscuro.png' });
// Restaurar preferencias de la cuenta de prueba
await p.evaluate(p0 => { localStorage.setItem('duna-prefs', p0 || '{}'); localStorage.removeItem('duna-wpimg:def'); }, prefs0);
ok(!errors.length, 'Sin errores JS ' + errors.join(' | '));
await br.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
