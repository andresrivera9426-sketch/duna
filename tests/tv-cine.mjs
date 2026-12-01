// TV en vivo y Cine libre dentro de DUNA (móvil): canales oficiales por YouTube con etiqueta de anuncios; películas con licencia visible.
// node tests/tv-cine.mjs [URL] [carpeta-capturas]
import puppeteer, { KnownDevices } from 'puppeteer-core';
const [BASE = 'http://localhost:8088/', OUT = '/workspace/duna-entrega/capturas/v112'] = process.argv.slice(2);
import fs from 'node:fs'; fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
const errors = []; p.on('pageerror', e => errors.push(e.message));
const popups = []; br.on('targetcreated', t => { if (t.type() === 'page') popups.push(t.url()); });
await p.goto(BASE); await p.waitForSelector('#f-user', { visible: true });
await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(1200);
await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
// --- TV ---
await p.evaluate(() => window.__duna.setTab('tv'));
await p.waitForSelector('.tv-card', { timeout: 30000 }); await sleep(1500);
const tv = await p.evaluate(() => ({ cards: [...document.querySelectorAll('.tv-card')].map(c => c.dataset.ch + (c.classList.contains('off') ? ':off' : ':live')), ads: document.querySelector('.tv-ads')?.innerText || '', mod: !!document.querySelector('.mod[data-mod="tv"], [data-mod="tv"]') }));
console.log('TV:', tv.cards.join(' '));
ok(tv.cards.length === 4 && ['caracol', 'noticias-caracol', 'rcn', 'noticias-rcn'].every(x => tv.cards.some(c => c.startsWith(x + ':'))), 'TV: Caracol, Noticias Caracol, RCN y Noticias RCN');
ok(/Puede incluir anuncios de la plataforma/.test(tv.ads), 'TV: etiqueta «Puede incluir anuncios de la plataforma»');
await p.screenshot({ path: OUT + '/tv-lista.png' });
const live = tv.cards.find(c => c.endsWith(':live'));
ok(!!live, 'TV: al menos una señal en vivo');
if (live) {
  await p.click(`.tv-card[data-ch="${live.split(':')[0]}"]`);
  await p.waitForSelector('.reader iframe', { timeout: 15000 });
  await sleep(4000);
  const r = await p.evaluate(() => ({ src: document.querySelector('.reader iframe')?.src || '', ads: document.querySelector('.reader .soc-ads')?.innerText || '' }));
  console.log('reproductor:', r.src.slice(0, 90));
  ok(/^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}/.test(r.src), 'TV: reproductor oficial de YouTube (nocookie) con el id resuelto en el servidor');
  ok(/Puede incluir anuncios de la plataforma/.test(r.ads), 'TV: la etiqueta de anuncios se ve en el reproductor');
  await p.screenshot({ path: OUT + '/tv-reproductor.png' });
  await p.evaluate(() => document.querySelector('.reader .rd-head .icon-btn')?.click()); await sleep(600);
}
// --- Cine ---
await p.evaluate(() => window.__duna.setTab('cine'));
await p.waitForSelector('.cin-tabs .chip[data-tab="clasicos"]', { timeout: 30000 }); await p.click('.cin-tabs .chip[data-tab="clasicos"]');
await p.waitForSelector('.cine-card', { timeout: 30000 }); await sleep(1500);
const n = await p.evaluate(() => ({ all: document.querySelectorAll('.cine-card').length, ok: document.querySelectorAll('.cine-card .cine-ok').length }));
ok(n.all >= 10 && n.ok === n.all, `Cine: ${n.all} películas verificadas en la portada`);
await p.screenshot({ path: OUT + '/cine-portada.png' });
await p.click('.cine-card[data-id="Sintel"]');
await p.waitForSelector('.cine-video', { timeout: 15000 });
const vid = await p.evaluate(() => new Promise(res => { const v = document.querySelector('.cine-video'); const done = () => res({ src: v.currentSrc || v.src, dur: v.duration, lic: document.querySelector('.cine-lic')?.innerText || '' }); if (v.readyState >= 1) done(); else { v.addEventListener('loadedmetadata', done, { once: true }); setTimeout(done, 25000); } }));
console.log('Sintel:', vid.src.slice(0, 80), 'duración', Math.round(vid.dur || 0), 's');
ok(/archive\.org\/download\/Sintel\//.test(vid.src) && vid.dur > 800, 'Cine: Sintel se reproduce dentro de DUNA desde Internet Archive (' + Math.round(vid.dur || 0) + ' s)');
ok(/CC BY 3\.0/.test(vid.lic) && /Blender Foundation/.test(vid.lic), 'Cine: licencia y atribución visibles en el reproductor');
await p.screenshot({ path: OUT + '/cine-reproductor.png' });
await p.evaluate(() => document.querySelector('.reader .rd-head .icon-btn')?.click()); await sleep(600);
await p.type('#cine-q', 'keaton'); await sleep(600);
await p.waitForFunction(() => document.querySelector('.cine-hint') && document.querySelectorAll('.cine-card').length > 0 || /No hay/.test(document.querySelector('#cine-list')?.innerText || ''), { timeout: 30000 }).catch(() => {});
const sr = await p.evaluate(() => [...document.querySelectorAll('.cine-card .cine-txt small:first-of-type')].map(s => parseInt(s.innerText)).filter(Boolean));
console.log('Búsqueda keaton:', sr.length, 'resultados, años', [...new Set(sr)].slice(0, 8).join(','));
ok(sr.length > 0 && sr.every(y => y <= 1929), 'Cine: la búsqueda solo trae obras anteriores a 1930');
await p.screenshot({ path: OUT + '/cine-busqueda.png' });
if (sr.length) {
  await p.evaluate(() => document.querySelector('#cine-list .cine-card')?.click()); await p.waitForFunction(() => { return [...document.querySelectorAll('.cine-video')].some(v => v.src && !/Sintel/.test(v.src)) || document.querySelector('.cine-player .soc-none'); }, { timeout: 40000 }).catch(() => {});
  await p.screenshot({ path: OUT + '/cine-busqueda-reproductor.png' });
  console.log('videos:', await p.evaluate(() => JSON.stringify([...document.querySelectorAll('video')].map(v => [v.className, v.getAttribute('src'), v.currentSrc]))));
  const s2 = await p.evaluate(() => [...document.querySelectorAll('.cine-video')].map(v => v.src).find(x => !/Sintel/.test(x)) || '' || '');
  ok(/archive\.org\/download\//.test(s2), 'Cine: resultado de búsqueda revisado por el servidor y reproducible · ' + s2.slice(0, 70));
}
ok(!popups.length, 'Sin pestañas nuevas ' + popups.join(' '));
ok(!errors.length, 'Sin errores JS ' + errors.join(' | '));
await br.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
