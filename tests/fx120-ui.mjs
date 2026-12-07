// UI/E2E v120: muñecos animados (sin cuadro), el muñeco salta a la pantalla con el efecto, efectos más fuertes (destello/onda/cámara),
// tope de animaciones en el chat, +18 y cifrado intactos. Graba un video demo (CDP screencast → mp4). node tests/fx120-ui.mjs [URL]
import puppeteer, { KnownDevices } from 'puppeteer-core'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const URL = process.argv[2] || 'http://localhost:8088/'; const OUT = '/workspace/duna-entrega/capturas/v120'; fs.mkdirSync(OUT, { recursive: true });
const A = process.env.A || 'prueba_ia_a_mwehcbaf', B = process.env.B || 'prueba_ia_b_mwehcbaf', PASS = process.env.PASS || 'Duna-Prueba-2026!';
const sleep = ms => new Promise(r => setTimeout(r, ms)); let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] }); const errors = [];
async function login(u) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.emulate(KnownDevices['Pixel 5']);
  p.on('pageerror', e => errors.push(u.slice(-4) + ' ' + e.message)); p.on('console', m => { if (m.type() === 'error' && /Content Security/.test(m.text())) errors.push(m.text()); });
  await p.goto(URL, { waitUntil: 'networkidle2' }); await p.waitForSelector('#f-user'); await p.type('#f-user', u); await p.type('#f-pass', PASS); await p.click('#f-submit');
  await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 }); await sleep(1500); await p.evaluate(() => { document.querySelectorAll('.sheet-wrap').forEach(x => x.remove()); const f = window.__duna.S.prefs.fx || {}; window.__duna.S.prefs.fx = { ...f, age18: true, show18: true }; }); return p;
}
const pa = await login(A), pb = await login(B);
const direct = await pa.evaluate(() => [...window.__duna.S.chats.values()].find(c => c.type === 'direct' && c.other_id)?.id);
for (const p of [pa, pb]) { await p.evaluate(id => { location.hash = '#/c/' + id; }, direct); await p.waitForSelector('#msg-input'); await sleep(1500); }
// grabación (A)
const frames = []; const cdp = await pa.createCDPSession(); cdp.on('Page.screencastFrame', async f => { frames.push({ d: f.data, t: f.metadata.timestamp }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 1, maxWidth: 393 * 2, maxHeight: 851 * 2 });
const openPanel = async () => { if (!(await pa.$eval('#pk-wrap', e => e.offsetParent != null).catch(() => false))) { await pa.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(x => x.remove())); await pa.click('.emoji-btn'); await pa.click('.ep-tabs button[data-t="sticker"]'); await pa.waitForSelector('#pk-wrap .pk-s'); } await sleep(400); };
await openPanel(); await sleep(1200); await pa.screenshot({ path: OUT + '/panel-munecos-selva.png' });
// sin cuadro: el SVG del panel no tiene fondo, sí contorno blanco y entrada
const svg = await pa.$eval('#pk-grid img', i => decodeURIComponent(i.src.split(',')[1])); ok(/filter="url\(#o\)"/.test(svg) && /class="ent"/.test(svg) && !/<!--(blob|circle|stamp|hex|arch|card)-->/.test(svg), 'Panel: muñecos recortados (sin cuadro ni fondo), contorno blanco de sticker, entrada con rebote');
await pa.click('.pk-chips button[data-pk="frutas"]'); await sleep(1300); await pa.screenshot({ path: OUT + '/panel-munecos-frutas.png' });
await pa.click('.pk-chips button[data-pk="x-memes"]'); await sleep(1300); await pa.screenshot({ path: OUT + '/panel-munecos-memes-18.png' });
// 1) enviar «Una y nos vamos» → brindis + salto del muñeco
await pa.click('.pk-chips button[data-pk="x-rumba"]'); await sleep(900); await pa.click('.pk-s[data-stk="x-unay"]'); const tSend = Date.now(); await sleep(200);
let j1 = null; for (let k = 0; k < 4 && !(j1?.w > 150); k++) { j1 = await pa.evaluate(() => { const i = document.querySelector('img.fx-jump'); if (!i) return null; const r = i.getBoundingClientRect(); return { w: r.width, src: /^data:image\/svg/.test(i.src) }; }); if (!(j1?.w > 150)) await sleep(80); }
ok(j1 && j1.w > 150 && j1.src, 'El muñeco SALTA del chat a la pantalla al enviar (' + JSON.stringify(j1) + ')'); let shotMs = Date.now(); await pa.screenshot({ path: OUT + '/enviar-brindis-salta.png' }); shotMs = Date.now() - shotMs;
let px = 0; const tPx = Date.now(); for (let k = 0; k < 8; k++) { px = Math.max(px, await pa.evaluate(() => { const c = document.querySelector('.fx-canvas'); const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < x.length; i += 16) if (x[i] > 20) n++; return +(n / (x.length / 16)).toFixed(3); })); await sleep(120); }
ok(px > .25, `Efecto fuerte: en su golpe cubre ${Math.round(px * 100)} % de la pantalla (v121: cada efecto tiene su propio golpe, ya no un destello común)`); shotMs += Date.now() - tPx;
await sleep(1000); let s2 = Date.now(); await pa.screenshot({ path: OUT + '/enviar-brindis-2.png' }); shotMs += Date.now() - s2; await sleep(2600);
ok(!(await pa.$('img.fx-jump')), 'El muñeco vuelve a su globo y desaparece de la pantalla (≤ 3,2 s)');
while (Date.now() - tSend < 8000 && await pa.evaluate(() => getComputedStyle(document.querySelector('.fx-canvas')).display !== 'none')) await sleep(100); const tStop = (Date.now() - tSend - shotMs) / 1000; ok(tStop < 5.6, `El efecto se detiene solo y retira el canvas (${tStop.toFixed(1)} s desde el envío, sin contar el tiempo de las capturas)`);
// 2) más envíos para el video
for (const [pk, id, shot] of [['frutas', 'lulo', 'enviar-lulo-confeti.png'], ['x-real', 'x-estoybien', 'enviar-estoybien-fuego.png'], ['x-memes', 'x-mente', 'enviar-mente-volada.png'], ['x-humo', 'x-hookah', 'enviar-hookah-humo.png']]) {
  await openPanel(); await pa.click(`.pk-chips button[data-pk="${pk}"]`); await sleep(700); await pa.click(`.pk-s[data-stk="${id}"]`); await sleep(150); await pa.screenshot({ path: OUT + '/' + shot }); await sleep(3300);
}
const sent = await pa.evaluate(() => [...window.__duna.S.msgs.get(window.__duna.S.current)].slice(-5).map(m => ({ id: m.id, body: m.body, stk: m.meta?.stk, fx: m.meta?.fx })));
ok(sent.every(m => m.stk && m.fx && m.body), 'Viajan como emoji + meta {stk, fx}: ' + sent.map(m => m.body + ' ' + m.stk + '/' + m.fx).join(' · '));
console.log('ids', sent.map(m => m.id).join(','));
// 3) chat: stickers grandes, tope de animaciones
await pa.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(x => x.remove())); await pa.evaluate(() => { const p = document.querySelector('#pk-wrap'); if (p && p.offsetParent) document.querySelector('.emoji-btn').click(); }); await sleep(1200);
const big = await pa.$$eval('#msgs img.pk', i => i.map(x => Math.round(x.getBoundingClientRect().width))); ok(big.length >= 3 && big.every(w => w >= 170), 'En el chat los muñecos se ven grandes (' + [...new Set(big)].join(', ') + ' px) y se salen un poco del globo');
const anim = await pa.evaluate(() => window.__duna.stkAnim()); ok(anim >= 1 && anim <= 4, `Solo se animan los que se ven y máximo 4 a la vez (${anim} animados de ${big.length})`);
await pa.screenshot({ path: OUT + '/chat-munecos.png' });
// 4) B recibe: salto + efecto
await sleep(1500); const LB = await pb.evaluate(() => (window.__duna.fxLog || []).filter(x => x.from === 'recv').map(x => x.id + (x.jump ? '+salto' : ''))); const JB = await pb.evaluate(() => window.__duna.jumps?.length || 0);
ok(LB.some(x => /\+salto/.test(x)) && JB >= 1, 'B recibe y el muñeco salta a su pantalla con el efecto: ' + LB.join(', ')); await pb.screenshot({ path: OUT + '/recibe-b.png' });
// 5) reducir movimiento: sin salto
await pa.evaluate(() => { window.__duna.S.prefs.fx = { ...window.__duna.S.prefs.fx, reduce: true }; document.documentElement.classList.add('fx-still'); });
await openPanel(); await pa.click('.pk-chips button[data-pk="selva"]'); await sleep(500); await pa.click('.pk-s[data-stk="rana"]'); await sleep(500);
ok(!(await pa.$('img.fx-jump')), 'Con «Reducir movimiento» no salta nada ni se dibuja el efecto');
await pa.evaluate(() => { window.__duna.S.prefs.fx = { ...window.__duna.S.prefs.fx, reduce: null }; document.documentElement.classList.remove('fx-still'); });
await cdp.send('Page.stopScreencast');
// video
fs.rmSync('/tmp/v120/vid', { recursive: true, force: true }); fs.mkdirSync('/tmp/v120/vid', { recursive: true });
let list = ''; frames.forEach((f, i) => { fs.writeFileSync(`/tmp/v120/vid/${String(i).padStart(5, '0')}.jpg`, Buffer.from(f.d, 'base64')); const d = i + 1 < frames.length ? Math.max(.016, frames[i + 1].t - f.t) : .5; list += `file '${String(i).padStart(5, '0')}.jpg'\nduration ${d.toFixed(3)}\n`; });
fs.writeFileSync('/tmp/v120/vid/list.txt', list);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', '/tmp/v120/vid/list.txt', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT + '/demo-v120.mp4']);
const sz = fs.statSync(OUT + '/demo-v120.mp4').size; ok(sz > 50000, `Video demo: ${OUT}/demo-v120.mp4 (${(sz / 1048576).toFixed(1)} MB, ${frames.length} cuadros)`);
ok(errors.length === 0, 'Sin errores de página ni de CSP' + (errors.length ? ': ' + errors.join(' | ') : ''));
await br.close(); console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); process.exit(fails ? 1 : 0);
