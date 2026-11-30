// Visor integrado: abrir foto, deslizar, zoom con doble toque, controles de video, Atrás cierra el visor y no el chat.
import puppeteer, { KnownDevices } from 'puppeteer-core';
const [BASE = 'http://localhost:8088/'] = process.argv.slice(2);
const U = process.env.A || 'prueba_ia_a_mwehcbaf', PEER = process.env.B || 'prueba_ia_b_mwehcbaf', PASS = process.env.PASS || 'Duna-Prueba-2026!';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
const errors = []; p.on('pageerror', e => errors.push(e.message));
await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#f-user', { visible: true });
await p.type('#f-user', U); await p.type('#f-pass', PASS); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(2500);
await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
const chatId = await p.evaluate(peer => [...window.__duna.S.chats.values()].find(c => c.type === 'direct' && window.__duna.S.profiles.get(c.other_id)?.username === peer)?.id, PEER);
await p.tap(`.chat-row[data-chat="${chatId}"]`); await p.waitForSelector('#msgs', { visible: true }); await sleep(4000);
const nJs = () => p.evaluate(() => performance.getEntriesByType('resource').filter(r => /mediaviewer|\/c\/.*\.js/.test(r.name)).map(r => r.name.split('/').pop()));
const before = await nJs();
// Foto: la primera foto del chat
await p.evaluate(() => { const a = [...document.querySelectorAll('#msgs .media:not(.vid)')]; const el = a[a.length - 2] || a[a.length - 1]; el.scrollIntoView({ block: 'center' }); el.click(); });
await p.waitForSelector('.mv', { timeout: 8000 }).catch(() => {});
ok(await p.$('.mv'), 'Tocar una foto abre el visor integrado');
ok((await nJs()).length > before.length, 'El visor se descargó al abrirlo (carga diferida): ' + (await nJs()).filter(x => !before.includes(x)).join(', '));
await sleep(2500);
const idx0 = await p.evaluate(() => document.querySelector('.mv-n')?.textContent);
ok(await p.evaluate(() => !!document.querySelector('.mv-slide.cur img.mv-img')?.naturalWidth), 'La foto se ve en el visor (' + idx0 + ')');
// Doble toque = zoom
const box = await p.evaluate(() => { const r = document.querySelector('.mv-slide.cur').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
await p.mouse.click(box.x, box.y); await sleep(80); await p.mouse.click(box.x, box.y); await sleep(500);
const tz = await p.evaluate(() => document.querySelector('.mv-slide.cur img.mv-img')?.style.transform || '');
ok(/scale\(2\.5\)/.test(tz) && /translate\(-\d/.test(tz), 'Doble toque hace zoom centrado en el toque (' + tz + ')');
await p.mouse.click(box.x, box.y); await sleep(80); await p.mouse.click(box.x, box.y); await sleep(500);
ok(!(await p.evaluate(() => document.querySelector('.mv-slide.cur img.mv-img')?.style.transform)), 'Otro doble toque vuelve al tamaño normal');
// Deslizar a la izquierda = siguiente
const drag = async dx => { await p.mouse.move(box.x, box.y); await p.mouse.down(); for (let k = 1; k <= 8; k++) { await p.mouse.move(box.x + dx * k / 8, box.y); await sleep(16); } await p.mouse.up(); await sleep(600); };
await drag(-260);
const idx1 = await p.evaluate(() => document.querySelector('.mv-n')?.textContent);
ok(idx1 !== idx0, `Deslizar cambia de foto/video (${idx0} → ${idx1})`);
// Si el actual es video: controles propios
for (let k = 0; k < 6 && !(await p.evaluate(() => !!document.querySelector('.mv-slide.cur video'))); k++) { const a = await p.evaluate(() => document.querySelector('.mv-n')?.textContent); await drag(-260); if (a === await p.evaluate(() => document.querySelector('.mv-n')?.textContent)) break; }
const isVid = await p.evaluate(() => !!document.querySelector('.mv-slide.cur video'));
ok(isVid, 'Hay un video en el carrusel del chat');
if (isVid) {
  await p.click('.mv-play'); await p.waitForFunction(() => { const v = document.querySelector('.mv-slide.cur video'); return v && !v.paused && v.currentTime > 0.3; }, { timeout: 30000 }).catch(() => {});
  ok(await p.evaluate(() => { const v = document.querySelector('.mv-slide.cur video'); return v && !v.paused; }), 'Video: reproducir con el botón propio');
  await p.evaluate(() => document.querySelector('.mv').classList.remove('ui-off'));
  await p.click('.mv-ctl .sp'); ok(await p.evaluate(() => document.querySelector('.mv-slide.cur video').playbackRate === 1.5), 'Video: velocidad 1.5x');
  await p.evaluate(() => document.querySelector('.mv').classList.remove('ui-off'));
  await p.click('.mv-ctl [aria-label="Silenciar"]'); ok(await p.evaluate(() => document.querySelector('.mv-slide.cur video').muted), 'Video: silenciar');
  await p.evaluate(() => { const s = document.querySelector('.mv-seek'); s.value = 900; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); });
  ok(await p.evaluate(() => { const v = document.querySelector('.mv-slide.cur video'); return v.currentTime > v.duration * 0.8; }), 'Video: la barra de progreso adelanta');
  await p.evaluate(() => document.querySelector('.mv').classList.remove('ui-off'));
  await p.click('.mv-ctl [aria-label="Pausar"]').catch(() => {}); ok(await p.evaluate(() => document.querySelector('.mv-slide.cur video').paused), 'Video: pausar');
}
// Atrás cierra el visor, no el chat
await p.evaluate(() => history.back()); await sleep(900);
ok(!(await p.$('.mv')), 'Atrás cierra el visor');
ok(await p.evaluate(id => window.__duna.S.current === id && !!document.querySelector('#msg-input') && location.hash.includes('/c/'), chatId), 'Atrás no cierra el chat');
// Escape también cierra; arrastrar hacia abajo también
await p.evaluate(() => { const a = [...document.querySelectorAll('#msgs .media:not(.vid)')]; a[a.length - 1].click(); }); await p.waitForSelector('.mv'); await sleep(800);
await p.mouse.move(box.x, box.y); await p.mouse.down(); for (let k = 1; k <= 8; k++) { await p.mouse.move(box.x, box.y + 30 * k); await sleep(16); } await p.mouse.up(); await sleep(800);
ok(!(await p.$('.mv')), 'Arrastrar hacia abajo cierra el visor');
ok(await p.evaluate(id => window.__duna.S.current === id, chatId), 'El chat sigue abierto');
// Video en línea desde la burbuja
await p.evaluate(() => { const a = [...document.querySelectorAll('#msgs .media.vid')]; const el = a[a.length - 1]; el.scrollIntoView({ block: 'center' }); el.querySelector('.vplay').click(); });
await p.waitForFunction(() => { const v = document.querySelector('#msgs .vinline'); return v && v.currentTime > 0.2; }, { timeout: 40000 }).catch(() => {});
ok(await p.evaluate(() => { const v = document.querySelector('#msgs .vinline'); return v && v.currentTime > 0.2; }), 'Video se reproduce dentro de la burbuja');
ok(!(await p.$('.mv')), 'Reproducir en línea no abre el visor');
// Menú del mensaje: "Preguntar a IA DUNA"
await p.evaluate(() => { const b = [...document.querySelectorAll('#msgs .mrow .bubble')].filter(x => x.querySelector('.txt')).pop(); b.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: 120, clientY: 300 })); }); await sleep(400);
const hasIA = await p.evaluate(() => { const b = [...document.querySelectorAll('.ctx-item')].find(x => /Preguntar a IA DUNA/.test(x.innerText)); b?.click(); return !!b; }); await sleep(400);
ok(hasIA && await p.evaluate(() => /^@IA /.test(document.getElementById('msg-input').value) && !!document.querySelector('#comp-extra .reply-bar')), 'Mantener presionado un mensaje → "Preguntar a IA DUNA" lo cita y prepara @IA');
ok(!(await p.$('.comp-box .ia-btn')) && !!(await p.$('.conv-head .ia-head')), 'El botón de IA ya no está en el redactor; está en el encabezado');
ok(!errors.length, 'Sin errores JS ' + errors.join(' | '));
await br.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
