// Cine (cartelera y estrenos). Modo real: servidor sin clave TMDB → "Cines y plataformas" + "Clásicos gratis".
// Modo simulado (MOCK=1): las respuestas de cartelera del servidor se reemplazan por datos con la forma real del servidor
// para probar pósters, filtros, ficha, tráiler dentro de DUNA y "dónde verla". node tests/cartelera.mjs
import puppeteer, { KnownDevices } from 'puppeteer-core';
import fs from 'node:fs';
const [BASE = 'http://localhost:8088/', OUT = '/workspace/duna-entrega/capturas/v113'] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const MOCK = process.env.MOCK === '1';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
const errors = []; p.on('pageerror', e => errors.push(e.message));
const popups = []; br.on('targetcreated', async t => { if (t.type() === 'page') { popups.push(t.url()); const pg = await t.page().catch(() => null); setTimeout(() => pg?.close().catch(() => {}), 300); } });
const ATTR = { tmdb: 'Este producto usa la API de TMDB pero no está respaldado ni certificado por TMDB.', jw: 'Datos de dónde ver: JustWatch.', ads: 'Puede incluir anuncios de la plataforma' };
const pic = id => `https://archive.org/services/img/${id}`;
const G = [{ id: 28, n: 'Acción' }, { id: 35, n: 'Comedia' }, { id: 27, n: 'Terror' }, { id: 16, n: 'Animación' }, { id: 18, n: 'Drama' }];
const it = (id, t, g, f, r, poster, m = 'movie') => ({ id, m, t, to: t, f, y: +f.slice(0, 4), p: pic(poster), b: null, r, v: 1200, g, s: 'Sinopsis de ' + t });
const LISTS = {
  cines: [it(1, 'Película de acción', ['Acción'], '2026-11-20', 7.4, 'Sintel'), it(2, 'Comedia familiar', ['Comedia'], '2026-11-27', 6.8, 'BigBuckBunny_124'), it(3, 'Terror en la casa', ['Terror'], '2026-11-13', 6.1, 'house_on_haunted_hill_ipod'), it(4, 'Animada', ['Animación'], '2026-11-06', 8.2, 'ElephantsDream')],
  proximos: [it(5, 'Estreno de diciembre', ['Drama'], '2026-12-11', null, 'Nosferatu_most_complete_version_93_mins.'), it(6, 'Estreno de Navidad', ['Comedia'], '2026-12-24', null, 'The_General_Buster_Keaton')],
  plataformas: [it(7, 'Serie del momento', ['Drama'], '2026-10-01', 8.4, 'Detour', 'tv'), it(8, 'Película en streaming', ['Acción'], '2026-09-12', 7.0, 'his_girl_friday')],
  tendencias: [it(9, 'Tendencia', ['Acción'], '2026-11-01', 7.7, 'ThePhantomoftheOpera')],
};
const FICHA = { id: 1, m: 'movie', t: 'Película de acción', to: 'Action Movie', f: '2026-11-14', fCO: '2026-11-20', p: pic('Sintel'), b: pic('Sintel'), r: 7.4, v: 1200, g: ['Acción', 'Aventura'], rt: 128, s: 'Una sinopsis en español para la prueba.', sLang: 'es', cert: '12', tag: 'Lema de prueba',
  dir: ['Dirección de prueba'], cast: ['Actor 1', 'Actriz 2'], trailers: [{ key: 'eRsGyueVLvQ', name: 'Tráiler oficial', lang: 'Español' }],
  donde: [{ id: 8, n: 'Netflix', logo: null, url: 'https://www.netflix.com/co/', tipo: 'Suscripción' }, { id: 2, n: 'Apple TV (alquiler)', logo: null, url: 'https://tv.apple.com/co', tipo: 'Alquiler' }],
  jw: 'https://www.themoviedb.org/movie/1/watch?locale=CO', tmdb: 'https://www.themoviedb.org/movie/1' };
const seen = [];
if (MOCK) {
  await p.setRequestInterception(true);
  p.on('request', r => {
    if (!/functions\/v1\/descubrir/.test(r.url())) return r.continue();
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
    if (r.method() === 'OPTIONS') return r.respond({ status: 200, headers: cors, body: 'ok' });
    let b = {}; try { b = JSON.parse(r.postData() || '{}'); } catch {}
    if (b.type === 'cartelera') { seen.push(b); let items = LISTS[b.lista] || []; if (b.genero) items = items.filter(x => x.g.includes(G.find(g => g.id === b.genero)?.n)); if (b.medio === 'serie') items = items.filter(x => x.m === 'tv');
      return r.respond({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ items, generos: G, proveedores: [{ id: 8, n: 'Netflix' }, { id: 337, n: 'Disney+' }], actualizado: new Date().toISOString(), attr: ATTR }) }); }
    if (b.type === 'cartelera-ficha') return r.respond({ status: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...FICHA, attr: ATTR }) });
    return r.continue();
  });
}
await p.goto(BASE); await p.waitForSelector('#f-user', { visible: true });
await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(1000);
await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
await p.evaluate(() => window.__duna.setTab('cine'));
await p.waitForSelector('.cin-tabs .chip', { timeout: 30000 }); await sleep(1500);
const tabs = await p.$$eval('.cin-tabs .chip', b => b.map(x => x.textContent));
console.log('Pestañas:', tabs.join(' | '));
const clickAndPopup = async (sel) => { const n = popups.length; await p.click(sel); for (let i = 0; i < 20 && popups.length === n; i++) await sleep(200); return popups[n] || ''; };
if (!MOCK && tabs[0] === 'En cines') {
  // Servidor real con clave TMDB: datos reales, capturas real-*
  const R = OUT + '/real-';
  ok(tabs.join() === 'En cines,Películas completas gratis,Próximos estrenos,En plataformas,Tendencias,Clásicos gratis', 'Con la clave: 6 pestañas (Películas completas gratis junto a la cartelera, antes de Clásicos gratis)');
  await p.waitForSelector('.cin-card'); await sleep(3000);
  const n1 = await p.$$eval('.cin-card', c => c.length), im = await p.$$eval('.cin-card img', c => c.filter(i => i.complete && i.naturalWidth > 0).length);
  ok(n1 >= 15, `En cines (Colombia): ${n1} títulos, ${im} pósters ya cargados en pantalla`);
  ok(await p.$eval('.cin-attr img', i => i.complete && i.naturalWidth > 0), 'Logo oficial de TMDB en la atribución');
  await p.screenshot({ path: R + 'en-cines.png' });
  const gens = await p.$$eval('.cin-gens .chip', c => c.length); ok(gens >= 10, `Filtros de género: ${gens - 1}`);
  await p.click('.cin-card'); await p.waitForSelector('#cin-syn', { timeout: 20000 }); await sleep(2500);
  const d1 = await p.evaluate(() => ({ t: [...document.querySelectorAll('.cin-ht h2')].pop()?.textContent, syn: [...document.querySelectorAll('#cin-syn')].pop()?.textContent, tr: !!document.querySelector('#cin-trailer'), cines: [...document.querySelectorAll('#cin-donde .lt')].length }));
  console.log('   ficha:', d1.t, '·', (d1.syn || '').slice(0, 70));
  ok(d1.syn && !/Todavía no hay/.test(d1.syn) && d1.tr && d1.cines === 4, 'Ficha real: sinopsis en español, tráiler y botones de cines');
  await p.screenshot({ path: R + 'ficha.png' });
  await p.evaluate(() => { const r = [...document.querySelectorAll('.cin-det')].pop(); r.parentElement.scrollTop = 99999; }); await sleep(400);
  await p.screenshot({ path: R + 'ficha-donde.png' });
  await p.click('#cin-trailer'); await p.waitForFunction(() => [...document.querySelectorAll('.reader iframe')].some(f => /youtube-nocookie\.com\/embed\//.test(f.src)), { timeout: 15000 }).catch(() => {});
  await sleep(5000);
  const yt = await p.evaluate(() => ({ src: [...document.querySelectorAll('.reader iframe')].map(f => f.src).find(s => /youtube/.test(s)) || '', ads: [...document.querySelectorAll('.reader .soc-ads')].pop()?.innerText || '' }));
  ok(/youtube-nocookie\.com\/embed\/[\w-]{11}/.test(yt.src) && /Puede incluir anuncios de la plataforma/.test(yt.ads), 'Tráiler oficial real dentro de DUNA con la etiqueta de anuncios');
  await p.screenshot({ path: R + 'trailer.png' });
  await p.evaluate(() => document.querySelectorAll('.reader').forEach(r => r.querySelector('.rd-head .icon-btn')?.click())); await sleep(800);
  await p.evaluate(() => document.querySelectorAll('.reader').forEach(r => r.querySelector('.rd-head .icon-btn')?.click())); await sleep(800);
  await p.click('.cin-tabs .chip[data-tab="proximos"]'); await p.waitForSelector('.cin-card', { timeout: 30000 }); await sleep(2500);
  const n2 = await p.$$eval('.cin-card', c => c.length); ok(n2 >= 5, `Próximos estrenos: ${n2}`);
  await p.screenshot({ path: R + 'proximos.png' });
  await p.click('.cin-tabs .chip[data-tab="plataformas"]'); await p.waitForSelector('#cin-prov', { timeout: 30000 }); await sleep(2500);
  const n3 = await p.$$eval('.cin-card', c => c.length);
  await p.select('#cin-prov', '8'); await sleep(3500);
  const n3b = await p.$$eval('.cin-card', c => c.length);
  ok(n3 >= 18 && n3b >= 10, `En plataformas: ${n3} películas en la primera tanda (carga más al bajar); solo Netflix: ${n3b}`);
  await p.screenshot({ path: R + 'plataformas-netflix.png' });
  await p.select('#cin-medio', 'serie'); await sleep(3500);
  const n3c = await p.$$eval('.cin-card', c => c.length); ok(n3c >= 10, `Series en Netflix: ${n3c}`);
  await p.click('.cin-card'); await p.waitForSelector('#cin-donde', { timeout: 20000 }); await sleep(2000);
  const provs = await p.evaluate(() => [...[...document.querySelectorAll('#cin-donde')].pop().querySelectorAll('.cin-prov')].map(x => x.textContent));
  const txt = await p.evaluate(() => [...document.querySelectorAll('.cin-det')].pop().innerText);
  ok(!/(^|\n)null(\n|$)/.test(txt) && !/War & Politics|Sci-Fi & Fantasy|Action & Adventure/.test(txt + await p.$$eval('.cin-card small', c => c.map(x => x.textContent).join(' '))), 'Ficha de serie sin «null» y con géneros en español');
  ok(provs.includes('Netflix'), 'Serie de Netflix: «Dónde verla» muestra Netflix · ' + provs.join(', '));
  await p.evaluate(() => { const r = [...document.querySelectorAll('.cin-det')].pop(); r.parentElement.scrollTop = 99999; }); await sleep(500);
  await p.screenshot({ path: R + 'serie-donde.png' });
  await p.evaluate(() => document.querySelectorAll('.reader').forEach(r => r.querySelector('.rd-head .icon-btn')?.click())); await sleep(800);
  await p.click('.cin-tabs .chip[data-tab="tendencias"]'); await p.waitForSelector('.cin-card', { timeout: 30000 }); await sleep(2500);
  ok((await p.$$eval('.cin-card', c => c.length)) >= 10, 'Tendencias de la semana');
  await p.screenshot({ path: R + 'tendencias.png' });
} else if (!MOCK) {
  ok(tabs.join() === 'Cines y plataformas,Películas completas gratis,Clásicos gratis', 'Sin clave TMDB: «Cines y plataformas», «Películas completas gratis» y «Clásicos gratis» (la cartelera aparece sola cuando el servidor tenga la clave)');
  const cines = await p.$$eval('#cin-cines .lt', b => b.map(x => x.querySelector('b').textContent));
  ok(cines.join() === 'Cine Colombia,Cinemark,Cineprox (antes Procinal),Royal Films', 'Cadenas: ' + cines.join(', '));
  const pl = await p.$$eval('#cin-plat .lt', b => b.length); ok(pl === 13, `Plataformas en Colombia: ${pl}`);
  await p.screenshot({ path: OUT + '/cine-sin-clave.png' });
  const u = await clickAndPopup('#cin-cines .lt[data-url="https://www.cinecolombia.com/"]');
  ok(/cinecolombia\.com/.test(u), 'Botón de Cine Colombia abre su página oficial · ' + u);
  const u2 = await clickAndPopup('#cin-plat .lt[data-url="https://www.netflix.com/co/"]');
  ok(/netflix\.com\/co/.test(u2), 'Botón de Netflix abre su página oficial');
  await p.click('.cin-tabs .chip[data-tab="clasicos"]'); await p.waitForSelector('.cine-card', { timeout: 30000 });
  ok((await p.$$eval('.cine-card', c => c.length)) >= 10, 'Clásicos gratis sigue con la lista verificada');
  await p.screenshot({ path: OUT + '/cine-clasicos.png' });
} else {
  ok(tabs.join() === 'En cines,Películas completas gratis,Próximos estrenos,En plataformas,Tendencias,Clásicos gratis', 'Con cartelera: 6 pestañas');
  await p.waitForSelector('.cin-card'); await sleep(1500);
  const cards = await p.$$eval('.cin-card', c => c.map(x => ({ t: x.querySelector('h3').textContent, img: !!x.querySelector('img'), r: x.querySelector('.cin-r')?.textContent })));
  ok(cards.length === 4 && cards.every(c => c.img) && cards[0].r === '★ 7,4', 'En cines: pósters con calificación');
  ok((await p.$$eval('#cin-cines .lt', b => b.length)) === 4, 'En cines: botones de las 4 cadenas debajo');
  ok(/TMDB pero no está respaldado/.test(await p.$eval('.cin-attr', e => e.textContent)) && /JustWatch/.test(await p.$eval('.cin-attr', e => e.textContent)), 'Atribución TMDB y JustWatch visible');
  await p.screenshot({ path: OUT + '/cine-cartelera.png' });
  await p.click('.cin-gens .chip[data-gen="27"]'); await sleep(800);
  const terr = await p.$$eval('.cin-card h3', c => c.map(x => x.textContent));
  ok(terr.join() === 'Terror en la casa' && seen.some(b => b.genero === 27), 'Filtro de género (Terror) consulta al servidor');
  await p.click('.cin-gens .chip[data-gen="0"]'); await sleep(800);
  await p.click('.cin-tabs .chip[data-tab="proximos"]'); await p.waitForSelector('.cin-card'); await sleep(500);
  const prox = await p.$$eval('.cin-card small', c => c.map(x => x.textContent));
  ok(prox.length === 2 && prox.every(x => /^Estreno /.test(x)), 'Próximos estrenos con fecha · ' + prox.join(' / '));
  await p.screenshot({ path: OUT + '/cine-proximos.png' });
  await p.click('.cin-tabs .chip[data-tab="plataformas"]'); await p.waitForSelector('#cin-medio'); await sleep(400);
  await p.select('#cin-medio', 'serie'); await sleep(800);
  await p.select('#cin-prov', '8'); await sleep(800);
  const lastB = seen[seen.length - 1];
  ok(lastB.lista === 'plataformas' && lastB.medio === 'serie' && lastB.proveedor === 8 && (await p.$$eval('.cin-card .cin-tag', t => t.length)) === 1, 'En plataformas: series de Netflix (filtros al servidor)');
  ok((await p.$$eval('#cin-plat .lt', b => b.length)) === 13, 'En plataformas: botones de las plataformas de Colombia');
  await p.screenshot({ path: OUT + '/cine-plataformas.png' });
  await p.click('.cin-tabs .chip[data-tab="cines"]'); await p.waitForSelector('.cin-card'); await sleep(500);
  await p.click('.cin-card[data-id="1"]'); await p.waitForSelector('#cin-trailer', { timeout: 15000 }); await sleep(1200);
  const det = await p.evaluate(() => ({ syn: document.querySelector('#cin-syn')?.textContent, meta: document.querySelector('.cin-meta')?.textContent, ads: document.querySelector('.cin-ads')?.textContent, provs: [...document.querySelectorAll('.cin-prov')].map(x => x.textContent), cines: document.querySelectorAll('#cin-donde .lt').length }));
  console.log('  ', det.meta);
  ok(det.syn === 'Una sinopsis en español para la prueba.' && /Estreno en Colombia/.test(det.meta) && /Clasificación 12/.test(det.meta) && /2 h 8 min/.test(det.meta), 'Ficha: sinopsis en español, estreno en Colombia, duración y clasificación');
  ok(/Puede incluir anuncios de la plataforma/.test(det.ads), 'Ficha: etiqueta de anuncios junto al tráiler');
  ok(det.provs.join() === 'Netflix,Apple TV (alquiler)' && det.cines === 4, 'Dónde verla: cines + Netflix (suscripción) + Apple TV (alquiler)');
  await p.screenshot({ path: OUT + '/cine-ficha.png' });
  await p.evaluate(() => document.querySelector('.reader:last-of-type .cin-det')?.scrollIntoView({ block: 'end' })); await sleep(300);
  await p.evaluate(() => { const r = [...document.querySelectorAll('.cin-det')].pop(); r.parentElement.scrollTop = 99999; }); await sleep(300);
  await p.screenshot({ path: OUT + '/cine-ficha-donde.png' });
  const u = await clickAndPopup('.cin-prov[data-prov="8"]'); ok(/netflix\.com\/co/.test(u), 'Botón de Netflix en la ficha abre la plataforma');
  await p.click('#cin-trailer'); await p.waitForFunction(() => [...document.querySelectorAll('.reader iframe')].some(f => /youtube-nocookie\.com\/embed\/eRsGyueVLvQ/.test(f.src)), { timeout: 15000 }).catch(() => {});
  await sleep(3000);
  const yt = await p.evaluate(() => ({ src: [...document.querySelectorAll('.reader iframe')].map(f => f.src).find(s => /youtube/.test(s)) || '', ads: [...document.querySelectorAll('.reader .soc-ads')].pop()?.innerText || '' }));
  ok(/youtube-nocookie\.com\/embed\/eRsGyueVLvQ/.test(yt.src) && /Puede incluir anuncios de la plataforma/.test(yt.ads), 'Tráiler oficial dentro de DUNA (YouTube) con la etiqueta de anuncios');
  await p.screenshot({ path: OUT + '/cine-trailer.png' });
}
ok(!errors.length, 'Sin errores JS ' + errors.join(' | '));
await br.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
