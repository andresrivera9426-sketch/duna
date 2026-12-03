// UI: Ajustes › YouTube Premium, poster «Ver en la app de YouTube», etiquetas, modo web (www.youtube.com) y tráiler. node tests/ytpremium-ui.mjs [URL]
import puppeteer, { KnownDevices } from 'puppeteer-core'; import fs from 'node:fs';
const URL = process.argv[2] || 'http://localhost:8088/'; const OUT = '/workspace/duna-entrega/capturas/v116'; fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms)); let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']); const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && /Content Security/.test(m.text())) errors.push(m.text()); });
await p.goto(URL, { waitUntil: 'networkidle2' }); await p.waitForSelector('#f-user'); await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 }); await sleep(1500); await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(x => x.remove()));
const closeAll = async () => { await p.evaluate(() => { document.querySelectorAll('.sheet-wrap,.reader').forEach(x => x.remove()); }); await sleep(200); };
const play = id => p.evaluate(id => window.__duna.openContent({ kind: 'video', url: 'https://www.youtube.com/watch?v=' + id, title: 'Prueba' }), id);
const state = () => p.evaluate(() => ({ ifr: document.querySelector('.soc-player iframe')?.src || '', poster: !!document.querySelector('#yt-poster'), ads: document.querySelector('.soc-ads')?.innerText || '', cont: !!document.querySelector('#yt-continue') }));
// 1) Por defecto
await p.evaluate(() => { localStorage.removeItem('duna-prefs'); window.__duna.S.prefs.yt = undefined; });
await play('dQw4w9WgXcQ'); await sleep(1500); let s = await state();
ok(/youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/.test(s.ifr) && !s.poster && /Puede incluir anuncios de la plataforma/.test(s.ads) && !s.cont, 'Sin Premium: reproductor nocookie, etiqueta «Puede incluir anuncios» y sin botón de YouTube · ' + s.ads);
await closeAll();
// 2) Ajustes
await p.evaluate(() => document.querySelector('.tabs .tab:last-child')?.click()); await sleep(1000);
if (!(await p.$('.info-row'))) { await p.evaluate(() => document.querySelector('.side-head [aria-label="Menú"]')?.click()); await sleep(300); await p.evaluate(() => [...document.querySelectorAll('button,[role=menuitem]')].find(x => /^Ajustes/.test(x.innerText.trim()))?.click()); await sleep(600); }
const rowTxt = await p.evaluate(() => [...document.querySelectorAll('.info-row')].map(x => x.innerText.replace(/\n/g, ' · ')).find(t => /YouTube Premium/.test(t)));
ok(!!rowTxt, 'Ajustes tiene la fila: ' + rowTxt);
await p.evaluate(() => [...document.querySelectorAll('.info-row')].find(b => /YouTube Premium/.test(b.textContent)).click()); await p.waitForSelector('#yt-premium', { timeout: 8000 }); await sleep(400);
ok(await p.$eval('#yt-opts', e => e.hidden), 'Opciones ocultas hasta declarar Premium'); await p.screenshot({ path: OUT + '/ajustes-yt-apagado.png' });
await p.click('#yt-premium'); await sleep(400);
ok(await p.$eval('#yt-opts', e => !e.hidden) && await p.evaluate(() => window.__duna.S.prefs.yt?.premium === true), 'Al activar «Tengo YouTube Premium» aparecen las opciones y se guarda en el teléfono');
ok(await p.$('#yt-web') != null && await p.$eval('#yt-web', e => e.checked), 'Web: opción «reproductor de youtube.com con mi sesión» activa por defecto en escritorio/Chrome (modo web)');
const txt = await p.$eval('.yt-set', e => e.innerText); ok(/cookies/.test(txt) && /no puede comprobar/i.test(txt) && /Google no lo permite/.test(txt), 'La hoja explica cookies de youtube.com, que Premium no se verifica y que no hay inicio de sesión dentro de DUNA');
await p.screenshot({ path: OUT + '/ajustes-yt-web.png' });
// 3) Modo web (navegador de escritorio con sesión) → www.youtube.com
await p.evaluate(() => { window.__duna.S.prefs.yt = { premium: true, app: false, web: true }; }); await closeAll();
await play('dQw4w9WgXcQ'); await sleep(1500); s = await state();
ok(/^https:\/\/www\.youtube\.com\/embed\/dQw4w9WgXcQ/.test(s.ifr) && /Sin anuncios si en este navegador tienes sesión de YouTube Premium/.test(s.ads) && s.cont, 'Modo web: iframe de www.youtube.com, etiqueta condicionada a la sesión y botón «Continuar en YouTube» · ' + s.ads);
await p.screenshot({ path: OUT + '/modo-web-youtube-com.png' }); await closeAll();
// 4) App nativa emulada → poster
await p.evaluate(() => { window.Capacitor = Object.assign(window.Capacitor || {}, { isNativePlatform: () => true }); window.__opened = []; window.open = (u, t, f) => { window.__opened.push([u, t, f]); return null; }; window.__duna.S.prefs.yt = { premium: true }; });
await play('dQw4w9WgXcQ'); await sleep(1500); s = await state();
ok(s.poster && !s.ifr && /^Sin anuncios con tu YouTube Premium · YouTube/.test(s.ads), 'App con Premium: tarjeta «Ver en la app de YouTube», sin reproductor insertado y etiqueta «Sin anuncios con tu YouTube Premium» · ' + s.ads);
ok(await p.evaluate(() => /sin anuncios/i.test(document.querySelector('#yt-open-app').innerText)), 'Botón principal dice «Ver en la app de YouTube (sin anuncios)»');
await p.screenshot({ path: OUT + '/app-poster-ver-en-youtube.png' });
await p.click('#yt-open-app'); await sleep(300);
const op = await p.evaluate(() => window.__opened); ok(op.length === 1 && op[0][0] === 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' && op[0][1] === '_system', 'El botón abre el enlace universal de YouTube con _system (app de YouTube): ' + JSON.stringify(op[0]));
await p.click('#yt-here'); await sleep(1500); s = await state();
ok(/youtube-nocookie\.com\/embed\//.test(s.ifr) && /Puede incluir anuncios de la plataforma/.test(s.ads) && s.cont, 'Si elige «Ver aquí»: reproductor nocookie (no host www en la app), etiqueta vuelve a «Puede incluir anuncios» y aparece «Continuar en YouTube»');
await p.screenshot({ path: OUT + '/app-ver-aqui.png' });
await p.click('#yt-continue'); await sleep(200); const op2 = await p.evaluate(() => window.__opened.at(-1)); ok(/^https:\/\/www\.youtube\.com\/watch\?v=dQw4w9WgXcQ/.test(op2[0]), 'Continuar en YouTube: ' + op2[0]);
await closeAll();
// 5) Shorts
await p.evaluate(() => window.__duna.openContent({ kind: 'video', url: 'https://www.youtube.com/shorts/abcdefghijk', title: 'Short' })); await sleep(1200);
await p.click('#yt-open-app'); await sleep(200); const op3 = await p.evaluate(() => window.__opened.at(-1)); ok(op3[0] === 'https://www.youtube.com/shorts/abcdefghijk', 'Short: abre /shorts/ en YouTube'); await closeAll();
// 6) Película completa (cine)
await p.evaluate(() => window.__duna.setTab('cine')); await p.waitForSelector('.cin-tabs .chip', { timeout: 30000 }); await sleep(1000);
await p.click('.cin-tabs .chip[data-tab="gratis"]'); await p.waitForSelector('.pg-card', { timeout: 60000 }); await sleep(1500); await p.click('.pg-card'); await p.waitForSelector('#pg-player', { timeout: 15000 }); await sleep(1500);
const pg = await p.evaluate(() => ({ poster: !!document.querySelector('#pg-player #yt-poster'), ads: document.querySelector('#pg-ads')?.innerText, ifr: !!document.querySelector('#pg-player iframe') }));
ok(pg.poster && !pg.ifr && /Sin anuncios con tu YouTube Premium/.test(pg.ads), 'Película completa en la app con Premium: tarjeta de YouTube y etiqueta «Sin anuncios» · ' + pg.ads);
await p.screenshot({ path: OUT + '/pelicula-poster.png' });
await p.click('#yt-here'); await sleep(1500); const pg2 = await p.evaluate(() => ({ ifr: document.querySelector('#pg-player iframe')?.src, ads: document.querySelector('#pg-ads')?.innerText, cont: !!document.querySelector('#yt-continue') }));
ok(/youtube-nocookie\.com\/embed\//.test(pg2.ifr) && /Puede incluir anuncios/.test(pg2.ads) && pg2.cont, 'Película: «Ver aquí» monta el reproductor y vuelve la etiqueta de anuncios · ' + pg2.ads);
ok(!errors.length, 'Sin errores JS/CSP ' + errors.join(' | '));
await br.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
