// UI/E2E: stickers animados, efectos al enviar y al recibir (una sola vez), «Enviar con efecto», Ajustes y reducir movimiento.
// Cuentas de prueba A y B (chat directo cifrado). node tests/fx-ui.mjs [URL]
import puppeteer, { KnownDevices } from 'puppeteer-core'; import fs from 'node:fs';
const URL = process.argv[2] || 'http://localhost:8088/'; const OUT = '/workspace/duna-entrega/capturas/v117'; fs.mkdirSync(OUT, { recursive: true });
const A = process.env.A || 'prueba_ia_a_mwehcbaf', B = process.env.B || 'prueba_ia_b_mwehcbaf', PASS = process.env.PASS || 'Duna-Prueba-2026!';
const sleep = ms => new Promise(r => setTimeout(r, ms)); let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] }); const errors = [];
async function login(u, dev) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.emulate(KnownDevices[dev]);
  p.on('pageerror', e => errors.push(u.slice(-4) + ' ' + e.message)); p.on('console', m => { if (m.type() === 'error' && /Content Security/.test(m.text())) errors.push(m.text()); });
  await p.goto(URL, { waitUntil: 'networkidle2' }); await p.waitForSelector('#f-user'); await p.type('#f-user', u); await p.type('#f-pass', PASS); await p.click('#f-submit');
  await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 }); await sleep(1500); await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(x => x.remove())); return p;
}
const pa = await login(A, 'Pixel 5'), pb = await login(B, 'Pixel 5');
const direct = await pa.evaluate(() => [...window.__duna.S.chats.values()].find(c => c.type === 'direct' && c.other_id)?.id);
const fxlog = p => p.evaluate(() => (window.__duna.fxLog || []).slice());
const canvasOn = p => p.evaluate(() => { const c = document.querySelector('.fx-canvas'); return !!c && getComputedStyle(c).display !== 'none'; });
const sendText = async (p, t, sel = '#send-btn') => { await p.click('#msg-input'); await p.type('#msg-input', t); await p.click(sel); };
// 1) Ajustes
await pa.evaluate(() => document.querySelector('.tabs .tab:last-child')?.click()); await sleep(900);
if (!(await pa.$('.info-row'))) { await pa.evaluate(() => document.querySelector('.side-head [aria-label="Menú"]')?.click()); await sleep(300); await pa.evaluate(() => [...document.querySelectorAll('button,[role=menuitem]')].find(x => /^Ajustes/.test(x.innerText.trim()))?.click()); await sleep(600); }
await pa.evaluate(() => [...document.querySelectorAll('.info-row')].find(b => /Efectos y stickers/.test(b.textContent)).click()); await pa.waitForSelector('#fx-on', { timeout: 8000 }); await sleep(300);
const defs = await pa.evaluate(() => ['fx-on', 'fx-auto', 'fx-snd', 'fx-vib', 'fx-anim'].map(i => document.getElementById(i).checked)); const vol = await pa.$eval('#fx-vol', e => +e.value);
ok(defs.every(Boolean) && vol >= 55 && await pa.$('#fx-reduce') != null, `Ajustes › Efectos y stickers: efectos, automáticos, sonido, vibración y stickers animados activos; volumen ${vol}% (v120: más fuerte); «reducir movimiento» presente`);
const nTest = await pa.$$eval('.fxs-test .fxp-it', e => e.length); ok(nTest === 24, `24 efectos para probar en Ajustes (${nTest})`);
await pa.screenshot({ path: OUT + '/ajustes-efectos.png' });
await pa.click('.fxs-test .fxp-it[data-fx="confetti"]'); await sleep(500);
let L = await fxlog(pa); ok(L.at(-1)?.id === 'confetti' && L.at(-1).from === 'preview' && L.at(-1).canvas === true, 'Probar «Confeti» dibuja el efecto (canvas) · ' + JSON.stringify(L.at(-1)));
await sleep(500); ok(L.at(-1).snd === true, 'El sonido sintetizado del efecto suena (Web Audio activo)');
await sleep(4300); ok(!(await canvasOn(pa)), 'El efecto se detiene solo (≤ 5 s) y retira el canvas');
// reducir movimiento: sin canvas
await pa.click('#fx-reduce'); await sleep(200); await pa.click('.fxs-test .fxp-it[data-fx="hearts"]'); await sleep(500); L = await fxlog(pa);
ok(L.at(-1).id === 'hearts' && L.at(-1).canvas === false && !(await canvasOn(pa)), 'Reducir movimiento: no se dibuja ningún efecto en pantalla');
await pa.click('#fx-reduce'); await pa.click('#fx-snd'); await pa.click('.fxs-test .fxp-it[data-fx="stars"]'); await sleep(400); L = await fxlog(pa); ok(L.at(-1).snd === false, 'Con «Sonidos» apagado no suena'); await pa.click('#fx-snd');
await pa.click('#fx-vib'); await pa.click('.fxs-test .fxp-it[data-fx="shake"]'); await sleep(300); L = await fxlog(pa); ok(L.at(-1).vib === false, 'Con «Vibración» apagada no vibra'); await pa.click('#fx-vib'); await sleep(1200);
await pa.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(x => x.remove()));
// 2) Chat y panel de stickers
await pa.evaluate(id => { location.hash = '#/c/' + id; }, direct); await pa.waitForSelector('#msg-input'); await sleep(1500);
await pb.evaluate(id => { location.hash = '#/c/' + id; }, direct); await pb.waitForSelector('#msg-input'); await sleep(1500);
const head0 = await pa.evaluate(() => { const r = document.querySelector('.conv-head').getBoundingClientRect(); const m = document.querySelector('#msgs').getBoundingClientRect(); return [r.top, r.height, m.left, m.width]; });
await pa.click('.emoji-btn'); await pa.click('.ep-tabs button[data-t="sticker"]'); await pa.waitForSelector('#pk-wrap .pk-s', { timeout: 8000 }); await sleep(800);
const packs = await pa.$$eval('.pk-chips button[data-pk]', b => b.map(x => x.dataset.pk)); ok(packs.length >= 5, 'Packs en el panel: ' + packs.join(', '));
let total = 0, bad = 0; for (const pk of packs) { await pa.click(`.pk-chips button[data-pk="${pk}"]`); await sleep(350); const r = await pa.$$eval('#pk-grid img', i => ({ n: i.length, bad: i.filter(x => !x.complete || !x.naturalWidth).length })); total += r.n; bad += r.bad; if (pk === 'selva') await pa.screenshot({ path: OUT + '/panel-selva.png' }); if (pk === 'neon') await pa.screenshot({ path: OUT + '/panel-neon.png' }); if (pk === 'frutas') await pa.screenshot({ path: OUT + '/panel-frutas.png' }); }
ok(total >= 40 && bad === 0, `${total} stickers en ${packs.length} packs, todos se dibujan (${bad} fallidos)`);
await pa.click('.pk-chips button[data-pk="selva"]'); await sleep(300);
// 3) Enviar sticker con efecto
await pa.click('.pk-s[data-stk="jaguar"]'); await sleep(500);
L = await fxlog(pa); ok(L.at(-1).id === 'rage' && L.at(-1).from === 'send' && L.at(-1).canvas, 'Al enviar el jaguar se lanza «Rabia» (v121: el jaguar ruge) en mi pantalla · ' + JSON.stringify(L.at(-1)));
await pa.screenshot({ path: OUT + '/enviar-jaguar-selva.png' }); await sleep(3600);
const sent = await pa.evaluate(() => { const l = [...window.__duna.S.msgs.get(window.__duna.S.current)].pop(); return { kind: l.kind, body: l.body, meta: l.meta, id: l.id, bubble: !!document.querySelector('#msgs img.pk[data-stk="jaguar"]') }; });
ok(sent.kind === 'text' && sent.body === '🐆' && sent.meta?.stk === 'jaguar' && sent.meta?.fx === 'rage' && sent.bubble, 'El mensaje viaja como texto «🐆» + meta {stk, fx} (clientes viejos ven el emoji) y se ve el sticker animado: ' + JSON.stringify(sent.meta));
// chispas y brillo del compositor al enviar
await pa.evaluate(() => { document.querySelector('.comp-box').classList.remove('fx-glow'); }); await sendText(pa, '🎉'); await sleep(350);
const glow = await pa.evaluate(() => document.querySelector('.comp-box').classList.contains('fx-glow')); L = await fxlog(pa);
ok(glow && L.at(-1).id === 'confetti' && L.at(-1).from === 'send', 'Enviar «🎉» solo: efecto automático «Confeti» + brillo del cuadro de texto/chispas del botón Enviar'); await pa.screenshot({ path: OUT + '/enviar-confeti-teclado.png' }); await sleep(3600);
// 4) B recibe: una sola vez
await sleep(1500); L = await fxlog(pb); const recv = L.filter(x => x.from === 'recv');
ok(recv.length >= 1 && recv.some(x => x.id === 'confetti' || x.id === 'rage'), 'B recibe y VE los mensajes con efecto: ' + recv.map(x => x.id).join(', '));
await pb.screenshot({ path: OUT + '/recibe-efecto.png' });
const nB = recv.length; await pb.evaluate(() => { location.hash = '#/'; }); await sleep(1200); await pb.evaluate(id => { location.hash = '#/c/' + id; }, direct); await sleep(2500);
ok((await fxlog(pb)).filter(x => x.from === 'recv').length === nB, 'Al volver a abrir el chat NO se repite el efecto (se ve una sola vez)');
// 5) Texto con palabra: B escribe «feliz cumpleaños», A recibe con fuegos artificiales
const nA = (await fxlog(pa)).filter(x => x.from === 'recv').length; await sendText(pb, 'Feliz cumpleaños Andrés'); await sleep(3500);
L = (await fxlog(pa)).filter(x => x.from === 'recv'); ok(L.length === nA + 1 && L.at(-1).id === 'fireworks', 'A recibe «Feliz cumpleaños» → Fuegos artificiales (recibido ' + L.at(-1)?.id + ')'); await pa.screenshot({ path: OUT + '/recibe-cumple-fuegos.png' }); await sleep(3000);
// 6) Enviar con efecto (mantener presionado Enviar)
await pa.click('#msg-input'); await pa.type('#msg-input', 'Hola con rayo'); await pa.evaluate(() => document.querySelector('#send-btn').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 300, clientY: 700 }))); await sleep(400);
const hasItem = await pa.evaluate(() => [...document.querySelectorAll('.ctx button, .ctx [role=menuitem], .ctx *')].some(x => /Enviar con efecto/.test(x.textContent)));
ok(hasItem, 'Mantener presionado Enviar muestra «Enviar con efecto…»'); await pa.evaluate(() => [...document.querySelectorAll('.ctx button, .ctx [role=menuitem]')].find(x => /Enviar con efecto/.test(x.textContent)).click());
await pa.waitForSelector('#fxp-grid .fxp-it', { timeout: 5000 }); const nfx = await pa.$$eval('#fxp-grid .fxp-it', e => e.length); ok(nfx === 24, 'El selector muestra los 24 efectos con su emoji'); await pa.screenshot({ path: OUT + '/selector-efecto.png' });
await pa.click('#fxp-grid .fxp-it[data-fx="lightning"]'); await sleep(500); ok((await fxlog(pa)).at(-1).id === 'lightning', 'Tocar un efecto lo previsualiza'); await sleep(1500);
await pa.click('#fxp-send'); await sleep(2500);
const lm = await pa.evaluate(() => { const l = [...window.__duna.S.msgs.get(window.__duna.S.current)].pop(); return { body: l.body, fx: l.meta?.fx, shake: document.querySelector('#conv').classList.contains('fx-shake'), tr: getComputedStyle(document.querySelector('#conv')).transform }; });
ok(lm.body === 'Hola con rayo' && lm.fx === 'lightning', 'Mensaje enviado con efecto «Rayo» elegido: ' + JSON.stringify(lm.fx)); await sleep(2000);
// 7) B con efectos apagados no ve efecto; auto apagado no agrega fx
await pb.evaluate(() => { const S = window.__duna.S; S.prefs.fx = { ...(S.prefs.fx || {}), on: false }; }); const nB2 = (await fxlog(pb)).length;
await sendText(pa, '🔥'); await sleep(3500); ok((await fxlog(pb)).length === nB2, 'B con «Efectos de pantalla» apagado: el mensaje 🔥 llega sin efecto, normal');
await pa.evaluate(() => { const S = window.__duna.S; S.prefs.fx = { ...(S.prefs.fx || {}), auto: false }; }); await sendText(pa, '❤️'); await sleep(1000);
const noAuto = await pa.evaluate(() => { const l = [...window.__duna.S.msgs.get(window.__duna.S.current)].pop(); return l.meta?.fx || null; }); ok(noAuto === null, 'Con «automáticos» apagado, ❤️ se envía sin efecto'); await sleep(2500);
// 8) Emoji grande animado y layout intacto
const big = await pa.evaluate(() => { const e = [...document.querySelectorAll('#msgs .txt.big.aemo')].pop(); const o = e?.querySelector('.eo'); return o ? { anim: o.dataset.ea, n: e.querySelectorAll('.eo').length, name: getComputedStyle(o).animationName, idle: getComputedStyle(o.firstChild).animationName, fs: getComputedStyle(e).fontSize } : null; });
ok(big && /eoIn/.test(big.name) && /^eo/.test(big.idle) && parseFloat(big.fs) >= 40, 'Emoji solo: grande y animado (' + JSON.stringify(big) + ')'); await pa.screenshot({ path: OUT + '/chat-emoji-grande.png' });
const head1 = await pa.evaluate(() => { const r = document.querySelector('.conv-head').getBoundingClientRect(); const m = document.querySelector('#msgs').getBoundingClientRect(); return [r.top, r.height, m.left, m.width]; });
ok(JSON.stringify(head0) === JSON.stringify(head1) && !(await pa.evaluate(() => document.querySelector('#conv').className.includes('fx-shake'))), 'El diseño del chat (cabecera y lista) queda igual tras los efectos: ' + JSON.stringify(head1));
ok(!errors.length, 'Sin errores JS/CSP ' + errors.join(' | '));
await br.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
