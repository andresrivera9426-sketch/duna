// UI/E2E: packs de stickers +18 (confirmación de edad, interruptor en Ajustes, envío/recepción cifrada, marcador para quien no lo activó).
// Cuentas de prueba A y B (chat directo cifrado). node tests/fx18-ui.mjs [URL]
import puppeteer, { KnownDevices } from 'puppeteer-core'; import fs from 'node:fs';
const URL = process.argv[2] || 'http://localhost:8088/'; const OUT = '/workspace/duna-entrega/capturas/v119'; fs.mkdirSync(OUT, { recursive: true });
const A = process.env.A || 'prueba_ia_a_mwehcbaf', B = process.env.B || 'prueba_ia_b_mwehcbaf', PASS = process.env.PASS || 'Duna-Prueba-2026!';
const sleep = ms => new Promise(r => setTimeout(r, ms)); let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] }); const errors = [];
async function login(u) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.emulate(KnownDevices['Pixel 5']);
  p.on('pageerror', e => errors.push(u.slice(-4) + ' ' + e.message)); p.on('console', m => { if (m.type() === 'error' && /Content Security/.test(m.text())) errors.push(m.text()); });
  await p.goto(URL, { waitUntil: 'networkidle2' }); await p.waitForSelector('#f-user'); await p.type('#f-user', u); await p.type('#f-pass', PASS); await p.click('#f-submit');
  await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 }); await sleep(1500); await p.evaluate(() => { document.querySelectorAll('.sheet-wrap').forEach(x => x.remove()); const f = window.__duna.S.prefs.fx || {}; window.__duna.S.prefs.fx = { ...f, age18: false, show18: false }; }); return p;
}
const pa = await login(A), pb = await login(B);
const direct = await pa.evaluate(() => [...window.__duna.S.chats.values()].find(c => c.type === 'direct' && c.other_id)?.id);
const fxlog = p => p.evaluate(() => (window.__duna.fxLog || []).slice());
const prefs = p => p.evaluate(() => window.__duna.S.prefs.fx || {});
const sheetText = p => p.evaluate(() => [...document.querySelectorAll('.sheet-wrap')].map(x => x.innerText).join('|'));
const clickBtn = (p, re) => p.evaluate(s => { const b = [...document.querySelectorAll('.sheet-wrap button')].find(x => new RegExp(s).test(x.textContent)); b?.click(); return !!b; }, re.source);
for (const p of [pa, pb]) { await p.evaluate(id => { location.hash = '#/c/' + id; }, direct); await p.waitForSelector('#msg-input'); await sleep(1500); }
// 1) Antes de confirmar
await pa.click('.emoji-btn'); await pa.click('.ep-tabs button[data-t="sticker"]'); await pa.waitForSelector('#pk-wrap .pk-s', { timeout: 8000 }); await sleep(600);
const base = await pa.$$eval('.pk-chips button[data-pk]', b => b.map(x => x.dataset.pk)); ok(base.length === 6 && !base.some(x => x.startsWith('x-')), 'Sin confirmar: solo los 6 packs generales (44 stickers) y NINGÚN pack +18 visible');
ok(await pa.$('#pk-lock') != null, 'Aparece el botón «🔞 Stickers +18» bloqueado'); await pa.screenshot({ path: OUT + '/panel-bloqueado-18.png' });
// 2) Confirmación de edad
await pa.click('#pk-lock'); await sleep(500); let T = await sheetText(pa); ok(/18/.test(T) && /mayor/i.test(T), 'Pide confirmar ser mayor de 18: ' + T.slice(0, 120).replace(/\n/g, ' ')); await pa.screenshot({ path: OUT + '/confirmar-edad.png' });
await clickBtn(pa, /^Cancelar$/); await sleep(400); let P = await prefs(pa); ok(!P.age18 && !P.show18 && await pa.$('#pk-lock') != null, 'Cancelar: no se activa nada, sigue bloqueado');
await pa.click('#pk-lock'); await sleep(500); await clickBtn(pa, /Sí, soy mayor/); await sleep(1200); P = await prefs(pa);
ok(P.age18 === true && P.show18 === true, 'Confirmar: edad declarada + «Mostrar stickers +18» activado');
const p18 = await pa.$$eval('.pk-chips button[data-pk]', b => b.map(x => ({ id: x.dataset.pk, badge: !!x.querySelector('.pk18') }))).then(a => a.filter(x => x.id.startsWith('x-')));
ok(p18.length === 6 && p18.every(x => x.badge) && await pa.$('#pk-lock') == null, '6 packs +18 con insignia «+18»: ' + p18.map(x => x.id).join(', '));
let total = 0, bad = 0; for (const { id } of p18) { await pa.click(`.pk-chips button[data-pk="${id}"]`); await sleep(500); const r = await pa.$$eval('#pk-grid img', i => ({ n: i.length, bad: i.filter(x => !x.complete || !x.naturalWidth).length })); total += r.n; bad += r.bad; await pa.screenshot({ path: `${OUT}/pack-${id}.png` }); }
ok(total >= 50 && bad === 0, `${total} stickers +18, todos se dibujan (${bad} fallidos)`);
// 3) Enviar con efecto nuevo (brindis): cifrado de extremo a extremo
await pa.click('.pk-chips button[data-pk="x-rumba"]'); await sleep(300); await pa.click('.pk-s[data-stk="x-unay"]'); await sleep(600);
let L = await fxlog(pa); ok(L.at(-1).id === 'party' && L.at(-1).from === 'send' && L.at(-1).canvas, 'Al enviar «Una y nos vamos» se lanza «Rumba» (v121) · ' + JSON.stringify(L.at(-1))); await pa.screenshot({ path: OUT + '/enviar-brindis.png' }); await sleep(3800);
const sent = await pa.evaluate(() => { const l = [...window.__duna.S.msgs.get(window.__duna.S.current)].pop(); return { kind: l.kind, body: l.body, meta: l.meta, id: l.id, bubble: !!document.querySelector('#msgs img.pk[data-stk="x-unay"]') }; });
ok(sent.kind === 'text' && sent.body === '🍺' && sent.meta?.stk === 'x-unay' && sent.meta?.fx === 'party' && sent.bubble, 'Viaja como texto «🍺» + meta {stk, fx} (clientes viejos ven el emoji) y se ve animado en mi chat');
// 4) B (sin confirmar) recibe: marcador, sin efecto, sin ver el arte
await sleep(2500); const ph = await pb.$$eval('#msgs .stk18-ph', e => e.length); L = await fxlog(pb);
ok(ph >= 1 && !(await pb.$('#msgs img.pk[data-stk="x-unay"]')) && !L.some(x => x.from === 'recv' && x.id === 'party'), 'B (no confirmó): ve «Sticker +18 · toca para ver», sin arte y SIN efecto (' + ph + ' marcador)'); await pb.screenshot({ path: OUT + '/recibe-sin-confirmar.png' });
// 5) B confirma desde el marcador
await (await pb.$$('#msgs .stk18-ph')).at(-1).click(); await sleep(500); await pb.screenshot({ path: OUT + '/recibe-confirmar.png' }); await clickBtn(pb, /Sí, soy mayor/); await sleep(1500);
ok(await pb.$('#msgs img.pk[data-stk="x-unay"]') != null && (await prefs(pb)).age18 === true, 'B toca el marcador → confirma edad → el sticker aparece animado');
// 6) A manda humo; B ya confirmado lo recibe con efecto
if (!(await pa.$eval('#pk-wrap', e => e.offsetParent != null).catch(() => false))) { await pa.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(x => x.remove())); await pa.click('.emoji-btn'); await pa.click('.ep-tabs button[data-t="sticker"]'); await pa.waitForSelector('#pk-wrap .pk-s'); } await pa.click('.pk-chips button[data-pk="x-humo"]'); await sleep(300); await pa.click('.pk-s[data-stk="x-pucho"]'); await sleep(4200);
await sleep(1500); L = await fxlog(pb); ok(L.some(x => x.from === 'recv' && x.id === 'smoke'), 'B recibe «Pensando…» y VE el efecto «Humo»: ' + JSON.stringify(L.filter(x => x.from === 'recv').map(x => x.id))); await pb.screenshot({ path: OUT + '/recibe-humo.png' });
// 7) DB: cifrado
const ids = await pa.evaluate(() => [...window.__duna.S.msgs.get(window.__duna.S.current)].filter(m => m.meta?.stk?.startsWith('x-')).map(m => m.id)); console.log('ids', ids.join(','));
// 8) Ajustes: apagar el interruptor oculta los +18 y marca los recibidos
await pa.evaluate(() => document.querySelector('.emoji-btn')?.click()); await pa.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(x => x.remove()));
await pa.evaluate(() => { location.hash = '#/'; }); await sleep(800);
await pa.evaluate(() => document.querySelector('.tabs .tab:last-child')?.click()); await sleep(900);
if (!(await pa.$('.info-row'))) { await pa.evaluate(() => document.querySelector('.side-head [aria-label="Menú"]')?.click()); await sleep(300); await pa.evaluate(() => [...document.querySelectorAll('button,[role=menuitem]')].find(x => /^Ajustes/.test(x.innerText.trim()))?.click()); await sleep(600); }
await pa.evaluate(() => [...document.querySelectorAll('.info-row')].find(b => /Efectos y stickers/.test(b.textContent)).click()); await pa.waitForSelector('#fx-18', { timeout: 8000 }); await sleep(300);
ok(await pa.$eval('#fx-18', e => e.checked) === true, 'Ajustes › «Mostrar stickers +18» aparece activado tras confirmar'); await pa.screenshot({ path: OUT + '/ajustes-18-on.png' });
await pa.click('#fx-18'); await sleep(300); P = await prefs(pa); ok(P.show18 === false && P.age18 === true, 'Apagar el interruptor: show18=false (la edad queda declarada)'); await pa.screenshot({ path: OUT + '/ajustes-18-off.png' });
await pa.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(x => x.remove())); await pa.evaluate(id => { location.hash = '#/c/' + id; }, direct); await pa.waitForSelector('#msg-input'); await sleep(1500);
ok(await pa.$$eval('#msgs .stk18-ph', e => e.length) >= 1, 'Con el interruptor apagado mis propios +18 quedan tapados'); await pa.screenshot({ path: OUT + '/chat-18-tapado.png' });
await pa.click('.emoji-btn'); await pa.click('.ep-tabs button[data-t="sticker"]'); await pa.waitForSelector('#pk-wrap .pk-s'); await sleep(500);
ok(await pa.$('#pk-lock') != null && (await pa.$$eval('.pk-chips button[data-pk]', b => b.length)) === 6, 'Panel vuelve a mostrar solo los 6 generales + botón +18');
await pa.click('#pk-lock'); await sleep(1500); ok((await prefs(pa)).show18 === true && await pa.$('#pk-lock') == null, 'El botón +18 reactiva sin volver a preguntar la edad (ya declarada)');
// 9) los 44 generales siguen
await pa.click('.pk-chips button[data-pk="selva"]'); await sleep(300); ok(await pa.$('.pk-s[data-stk="jaguar"]') != null, 'Los stickers anteriores siguen disponibles');
ok(errors.length === 0, 'Sin errores de página ni de CSP' + (errors.length ? ': ' + errors.join(' | ') : ''));
await br.close(); console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); process.exit(fails ? 1 : 0);
