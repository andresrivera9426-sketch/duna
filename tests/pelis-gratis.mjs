// Cine › "Películas completas gratis" contra el servidor real: pestaña junto a la cartelera (antes de Clásicos gratis), lista
// revisada por el servidor, filtros, búsqueda, reproducción dentro de DUNA con la etiqueta de anuncios y la atribución del canal.
// node tests/pelis-gratis.mjs [base] [carpeta de capturas]
import puppeteer, { KnownDevices } from 'puppeteer-core';
import fs from 'node:fs';
const [BASE = 'http://localhost:8088/', OUT = '/workspace/duna-entrega/capturas/v114'] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true }); const R = OUT + '/real-';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
const errors = []; p.on('pageerror', e => errors.push(e.message));
const popups = []; br.on('targetcreated', async t => { if (t.type() === 'page') { popups.push(t.url()); const pg = await t.page().catch(() => null); setTimeout(() => pg?.close().catch(() => {}), 300); } });
await p.goto(BASE); await p.waitForSelector('#f-user', { visible: true });
await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(1000);
await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
await p.evaluate(() => window.__duna.setTab('cine'));
await p.waitForSelector('.cin-tabs .chip', { timeout: 30000 }); await sleep(1500);
const tabs = await p.$$eval('.cin-tabs .chip', b => b.map(x => x.dataset.tab));
console.log('Pestañas:', tabs.join(' | '));
ok(tabs.includes('gratis') && tabs.indexOf('gratis') < tabs.indexOf('clasicos') && tabs.indexOf('gratis') <= 1, 'Pestaña "Películas completas gratis" junto a la cartelera y antes de "Clásicos gratis"');
const vis = await p.$eval('.cin-tabs .chip[data-tab="gratis"]', b => { const r = b.getBoundingClientRect(); return r.right <= innerWidth && r.left >= 0; });
ok(vis, 'La pestaña se ve sin desplazar en un teléfono (Pixel 5)');
await p.click('.cin-tabs .chip[data-tab="gratis"]'); await p.waitForSelector('.pg-card', { timeout: 60000 }); await sleep(3000);
const total = await p.$eval('#pg-count', e => parseInt(e.textContent)); const n1 = await p.$$eval('.pg-card', c => c.length);
const im = await p.$$eval('.pg-card img', c => c.filter(i => i.complete && i.naturalWidth > 0).length);
ok(total >= 100, `Películas completas gratis: ${total} en la lista (${n1} en la primera tanda, ${im} miniaturas cargadas)`);
const durs = await p.$$eval('.pg-len', c => c.map(x => x.textContent)); ok(durs.length && durs.every(d => /^\d+ h \d\d min$/.test(d)), 'Todas muestran más de 1 hora: ' + durs.slice(0, 4).join(', '));
const gens = await p.$$eval('.cin-gens .chip', b => b.map(x => x.textContent)); ok(gens.length >= 8, `Filtros de género: ${gens.length - 1} (${gens.slice(1, 7).join(', ')}…)`);
await p.screenshot({ path: R + 'gratis-lista.png' });
// Género
const gTer = gens.find(g => g === 'Terror') || gens[2];
await p.evaluate(g => [...document.querySelectorAll('.cin-gens .chip')].find(b => b.textContent === g).click(), gTer); await sleep(1200);
const nG = await p.$eval('#pg-count', e => parseInt(e.textContent));
ok(nG > 0 && nG < total, `Género ${gTer}: ${nG}`); await p.screenshot({ path: R + 'gratis-genero.png' });
await p.evaluate(() => [...document.querySelectorAll('.cin-gens .chip')][0].click()); await sleep(800);
// Canal e idioma
const chans = await p.$$eval('#pg-canal option', o => o.map(x => [x.value, x.textContent]).filter(x => x[0]));
ok(chans.length >= 4, 'Canales oficiales con películas: ' + chans.map(c => c[1]).join(', '));
await p.select('#pg-canal', chans[0][0]); await sleep(800); const nC = await p.$eval('#pg-count', e => parseInt(e.textContent));
const cards = await p.$$eval('.pg-card small', c => c.map(x => x.textContent));
ok(nC > 0 && cards.every(t => t.includes(chans[0][1])), `Solo ${chans[0][1]}: ${nC}`);
await p.select('#pg-canal', ''); await p.select('#pg-lang', 'es'); await sleep(800); const nEs = await p.$eval('#pg-count', e => parseInt(e.textContent));
ok(nEs > 0 && !(await p.$$eval('.pg-card .cin-tag', t => t.filter(x => x.textContent === 'Inglés').length)), `En español: ${nEs}`);
await p.select('#pg-lang', ''); await sleep(600);
// Búsqueda
const first = await p.$eval('.pg-card h3', e => e.textContent); const word = first.split(/\s+/).find(w => w.length > 4) || first.split(/\s+/)[0];
await p.type('#pg-q', word); await sleep(900); const nQ = await p.$eval('#pg-count', e => parseInt(e.textContent));
ok(nQ >= 1 && nQ < total, `Búsqueda "${word}": ${nQ}`); await p.$eval('#pg-q', e => { e.value = ''; e.dispatchEvent(new Event('input')); }); await sleep(900);
// Reproducción dentro de DUNA
// Se reproduce la más reciente en español (esta prueba corre desde una conexión en Colombia)
await p.select('#pg-canal', ''); await p.select('#pg-lang', 'es'); await sleep(800);
const v = await p.$eval('.pg-card', c => c.dataset.v); await p.click('.pg-card');
await p.waitForFunction(() => [...document.querySelectorAll('.reader iframe')].some(f => /youtube-nocookie\.com\/embed\//.test(f.src)), { timeout: 15000 }).catch(() => {});
await sleep(7000);
const pl = await p.evaluate(() => ({ src: [...document.querySelectorAll('.reader iframe')].map(f => f.src).find(s => /youtube/.test(s)) || '', ads: document.querySelector('#pg-ads')?.innerText || '', src2: document.querySelector('#pg-src')?.innerText || '', h2: document.querySelector('.pg-det h2')?.textContent || '' }));
ok(pl.src.includes('/embed/' + v) && /Puede incluir anuncios de la plataforma/.test(pl.ads), 'Película completa dentro de DUNA (YouTube insertado) con la etiqueta de anuncios: ' + pl.h2);
ok(/Publicada por .+ en YouTube · canal oficial de/.test(pl.src2), 'Atribución del canal: ' + pl.src2);
const st = await p.evaluate(() => ({ err: document.querySelector('#pg-player')?.dataset.err || '', ready: document.querySelector('#pg-player')?.dataset.ready || '' }));
ok(!st.err, 'YouTube no reportó error en el reproductor de DUNA' + (st.err ? ' (código ' + st.err + ')' : '') + (st.ready ? ' · API lista' : ''));
const fr = p.frames().find(f => /youtube-nocookie\.com\/embed\//.test(f.url()));
const yt = fr ? await fr.evaluate(() => ({ err: /unavailable|no disponible|not made this video available/i.test(document.body.innerText) ? document.body.innerText.slice(0, 120) : '', title: document.querySelector('.ytp-title-link, .ytp-title-text')?.innerText || '', video: !!document.querySelector('video') })).catch(e => ({ err: 'frame ' + e.message })) : { err: 'sin frame' };
ok(!yt.err && yt.video, 'El reproductor de YouTube cargó la película sin error' + (yt.title ? ': ' + yt.title : '') + (yt.err ? ' — ' + yt.err : ''));
await p.screenshot({ path: R + 'gratis-reproductor.png' });
await p.evaluate(() => document.querySelector('.reader .rd-body')?.scrollBy(0, 500)); await sleep(800); await p.screenshot({ path: R + 'gratis-ficha.png' });
await p.evaluate(() => document.querySelectorAll('.reader').forEach(r => r.querySelector('.rd-head .icon-btn')?.click())); await sleep(1000);
// Una segunda película, de otro canal (FilmRise, en inglés)
const fr2 = chans.find(c => c[1] === 'FilmRise Movies')?.[0];
if (fr2) {
  await p.select('#pg-lang', ''); await p.select('#pg-canal', fr2); await sleep(800); await p.click('.pg-card'); await sleep(9000);
  const e2 = await p.evaluate(() => ({ err: document.querySelector('#pg-player')?.dataset.err || '', msg: document.querySelector('#pg-err')?.innerText || '', t: document.querySelector('.pg-det h2')?.textContent }));
  ok(!e2.err, 'FilmRise también se reproduce dentro de DUNA: ' + e2.t + (e2.err ? ' (YouTube código ' + e2.err + ': ' + e2.msg.replace(/\n/g, ' ') + ')' : ''));
  await p.screenshot({ path: R + 'gratis-filmrise.png' });
  await p.evaluate(() => document.querySelectorAll('.reader').forEach(r => r.querySelector('.rd-head .icon-btn')?.click())); await sleep(1000);
  await p.select('#pg-canal', ''); await p.select('#pg-lang', 'es'); await sleep(600);
}
await p.evaluate(() => document.querySelector('#pg-canales')?.scrollIntoView()); await sleep(800); await p.screenshot({ path: R + 'gratis-canales.png' });
// Clásicos sigue funcionando
await p.click('.cin-tabs .chip[data-tab="clasicos"]'); await p.waitForSelector('.cine-card', { timeout: 30000 }).catch(() => {});
ok((await p.$$('.cine-card')).length > 0, 'Clásicos gratis sigue disponible');
ok(!errors.length, 'Sin errores JS ' + errors.join(' | ').slice(0, 200));
await br.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
