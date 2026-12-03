// Sugerencias de imágenes: foto de perfil, fondo del chat y banner. node tests/gallery-ui.mjs [URL]
import puppeteer, { KnownDevices } from 'puppeteer-core';
const URL = process.argv[2] || 'http://localhost:8088/'; const OUT = '/workspace/duna-entrega/capturas/v115';
const sleep = ms => new Promise(r => setTimeout(r, ms)); let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']); const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && /Content Security|CSP|Refused/i.test(m.text())) errors.push('CSP: ' + m.text()); });
await p.goto(URL, { waitUntil: 'networkidle2' }); await p.waitForSelector('#f-user'); await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 }); await sleep(2000); await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(x => x.remove()));
const click = async sel => { await p.waitForSelector(sel, { visible: true, timeout: 10000 }); await p.click(sel); await sleep(700); };
await p.evaluate(() => { localStorage.removeItem('duna-banner:' + window.__duna.S.user.id); });
await p.evaluate(() => document.querySelector('.tabs .tab:last-child').click()); await sleep(1200);
await click('#banner-sug'); await p.waitForSelector('.gal-item'); await sleep(800);
const n = await p.evaluate(() => document.querySelectorAll('.gal-item').length); const cats = await p.evaluate(() => [...document.querySelectorAll('.gal-chip')].map(x => x.innerText));
ok(n >= 5 && cats.length >= 4, `Banner: ${n} sugerencias en categorías ${cats.join(' · ')}`);
const bad = await p.evaluate(() => [...document.querySelectorAll('.gal-item img')].filter(i => !i.complete || i.naturalWidth === 0).length); ok(bad === 0, 'Todas las miniaturas se dibujan (SVG propio, sin red)');
await p.screenshot({ path: `${OUT}/sugerencias-banner.png` });
await p.click('.gal-chip:nth-child(2)'); await sleep(500); await p.click('.gal-item'); await sleep(2500);
const b = await p.evaluate(() => { const k = 'duna-banner:' + window.__duna.S.user.id; const v = localStorage.getItem(k); return { len: v?.length, jpg: v?.startsWith('data:image/jpeg'), shown: !!document.querySelector('.banner-edit.has') }; });
ok(b.jpg && b.len > 2000 && b.shown, `Banner elegido y guardado (JPEG ${Math.round(b.len / 1024)} KB) y visible en el perfil`);
await p.screenshot({ path: `${OUT}/perfil-con-banner.png` });
// Foto de perfil
await click('#avatar-sug'); await p.waitForSelector('.gal-avatar .gal-item'); await sleep(600); await p.screenshot({ path: `${OUT}/sugerencias-foto-perfil.png` });
const before = await p.evaluate(() => window.__duna.S.me.avatar_path); await p.click('.gal-chip:nth-child(3)'); await sleep(400); await p.click('.gal-avatar .gal-item'); await sleep(5000);
const after = await p.evaluate(() => window.__duna.S.me.avatar_path); ok(after && after !== before && /\.webp$/.test(after), 'Foto de perfil sugerida subida como WebP: ' + after);
await p.screenshot({ path: `${OUT}/perfil-foto-nueva.png` });
// Fondo del chat
await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(x => x.remove()));
await p.evaluate(() => { location.hash = '#/c/037bfbfb-a345-411b-a9a2-5c417bfd0b9c'; }); await p.waitForSelector('#msg-input'); await sleep(1500);
await p.evaluate(() => { const b = [...document.querySelectorAll('.conv-head button, .conv-head .icon-btn')].pop(); b.click(); }); await sleep(600);
const menu = await p.evaluate(() => [...document.querySelectorAll('button,[role=menuitem]')].filter(x => /Fondo de pantalla/.test(x.innerText)).length);
if (menu) await p.evaluate(() => [...document.querySelectorAll('button,[role=menuitem]')].find(x => /Fondo de pantalla/.test(x.innerText)).click());
await click('#wp-suggest'); await p.waitForSelector('.gal-wallpaper .gal-item'); await sleep(800); await p.screenshot({ path: `${OUT}/sugerencias-fondo-chat.png` });
await p.click('.gal-chip:nth-child(2)'); await sleep(400); await p.click('.gal-wallpaper .gal-item'); await sleep(3000);
const w = await p.evaluate(() => { const v = document.querySelector('#conv'); return { cls: v.className, bg: v.style.backgroundImage }; });
ok(/wp-foto/.test(w.cls) && /url\(/.test(w.bg), 'Fondo del chat aplicado desde la sugerencia');
await p.screenshot({ path: `${OUT}/chat-con-fondo-sugerido.png` });
ok(!errors.length, 'Sin errores JS/CSP ' + errors.join(' | '));
await br.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
