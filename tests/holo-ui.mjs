// Saludo holograma: franjas (reloj simulado), máx. 3 al día, tocar para cerrar, Ajustes, movimiento reducido, no bloquea, medidas y capturas.
// node tests/holo-ui.mjs [URL] [carpeta-capturas]
import puppeteer, { KnownDevices } from 'puppeteer-core'; import fs from 'node:fs';
const URL_ = process.argv[2] || 'http://localhost:8097/'; const OUT = process.argv[3] || '/workspace/duna-entrega/capturas/v118'; fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms)); let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const errors = []; const iaReq = [];
// Reloj simulado: solo `new Date()` sin argumentos (Date.now queda real para no romper la sesión)
const fakeClock = h => { if (sessionStorage.__fakeH == null) sessionStorage.__fakeH = h; const D0 = Date; Object.defineProperty(window, '__fakeH', { get: () => (sessionStorage.__fakeH == null ? null : +sessionStorage.__fakeH), set: v => { sessionStorage.__fakeH = v; } }); const D = D0; window.Date = class extends D0 { constructor(...a) { if (a.length || window.__fakeH == null) super(...a); else { const n = new D(); n.setHours(Math.floor(window.__fakeH), Math.round((window.__fakeH % 1) * 60), 0, 0); super(n.getTime()); } } }; window.Date.now = D.now; window.Date.UTC = D.UTC; window.Date.parse = D.parse; };
async function newPage(device = 'Pixel 5', clockH = null, extra = {}) {
  const p = await br.newPage(); if (typeof device === 'string') await p.emulate(KnownDevices[device]); else await p.setViewport(device);
  await p.emulateTimezone('America/Bogota');
  if (extra.reduced) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && /Content Security/.test(m.text())) errors.push(m.text()); });
  p.on('request', r => { if (/functions\/v1\/ia$/.test(r.url()) && r.method() === 'POST') iaReq.push(r.postData() || ''); });
  if (clockH != null) await p.evaluateOnNewDocument(fakeClock, clockH);
  return p;
}
async function login(p) {
  await p.goto(URL_, { waitUntil: 'networkidle2' });
  if (await p.$('#f-user')) { await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit'); }
  await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 });
}
const setClock = (p, h) => p.evaluate(h => { sessionStorage.__fakeH = h; }, h);
const holo = p => p.evaluate(() => { const e = document.getElementById('holo-greet'); return e ? { t: e.querySelector('.holo-t')?.textContent, l: e.querySelector('.holo-l')?.textContent, slot: e.dataset.slot, kind: e.dataset.kind } : null; });
const quitaSheets = p => p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
const waitHolo = async (p, ms = 9000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const x = await holo(p); if (x) return x; await sleep(250); } return null; };
const needHolo = p => p.waitForFunction(() => window.__duna?.holo, { timeout: 15000 });
const waitGone = async (p, ms = 9000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (!(await holo(p))) return Date.now() - t0; await sleep(100); } return -1; };

const openIA = async p => { await quitaSheets(p); await p.evaluate(() => document.querySelector('.tabs .tab:last-child')?.click()); await sleep(700);
  if (!(await p.$('.info-row'))) { await p.evaluate(() => document.querySelector('.side-head [aria-label="Menú"]')?.click()); await sleep(300); await p.evaluate(() => [...document.querySelectorAll('button,[role=menuitem]')].find(x => /^Ajustes/.test(x.innerText.trim()))?.click()); await sleep(700); }
  await p.evaluate(() => [...document.querySelectorAll('.info-row')].find(b => /IA DUNA/.test(b.textContent))?.click()); await p.waitForSelector('#ia-holo', { timeout: 8000 }); await sleep(300); };
// ===== 1) Cada apertura saluda (sin límite diario); el texto cambia con la franja; volver de segundo plano solo tras ≥5 min =====
let p = await newPage('Pixel 5', 7.2); await p.goto(URL_, { waitUntil: 'networkidle2' }); await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('duna-holo:')) localStorage.removeItem(k); });
await login(p); await p.evaluate(() => { const S = window.__duna.S; S.prefs.ia = { ...(S.prefs.ia || {}) }; delete S.prefs.ia.holo; delete S.prefs.ia.holoVoz; S.prefs.sound = true; S.prefs.quiet = { on: false }; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); });
await quitaSheets(p); await p.reload({ waitUntil: 'networkidle2' }); await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 });
let g = await waitHolo(p, 12000);
ok(g && g.slot === 'manana' && /^☀️ Buenos días, \S+/.test(g.t), 'Mañana (7:12): saluda por el nombre · ' + (g ? g.t + ' | ' + g.l : 'no apareció'));
await sleep(1300);
const gone1 = await waitGone(p); ok(gone1 > 2000 && gone1 < 6500, `Se cierra solo (~${(gone1 / 1000).toFixed(1)} s más; total ≈ 4–5 s)`);
// aperturas en frío seguidas: cada una saluda, con el texto de su franja
let seq = [[7.5, 'manana', /Buenos días/], [9.0, 'manana', /Buenos días/], [14.0, 'tarde', /Buenas tardes/], [14.2, 'tarde', /Buenas tardes/], [21.0, 'noche', /Buenas noches/], [22.5, 'noche', /Buenas noches/], [1.5, 'noche', /Buenas noches/], [5.5, 'manana', /Buenos días/]];
let okAll = 0;
for (const [hh, slot, re] of seq) {
  await setClock(p, hh); await p.reload({ waitUntil: 'networkidle2' }); await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 });
  g = await waitHolo(p, 12000); const good = !!g && g.slot === slot && re.test(g.t); if (good) okAll++; ok(good, `Apertura en frío a las ${hh}: saluda (${slot}) · ${g ? g.t + ' | ' + g.l : 'no apareció'}`);
  await p.evaluate(() => window.__duna.holo.dismiss(true));
}
ok(okAll === seq.length && seq.length > 3, `${okAll} aperturas seguidas = ${okAll} saludos (más de 3 en el mismo día: sin límite)`);
// volver de segundo plano
const resume = async (hiddenMin) => { await p.evaluate(m => { window.__duna.holo.dismiss(true); window.__holoHiddenAt = Date.now() - m * 60e3; document.dispatchEvent(new Event('visibilitychange')); }, hiddenMin); await sleep(2600); return await holo(p); };
await p.evaluate(() => window.__duna.holo.reset()); await quitaSheets(p);
ok(!(await resume(1)), 'Volver a DUNA tras 1 min fuera: NO saluda (cambio rápido de app)');
ok(!(await resume(4.9)), 'Volver tras 4,9 min: NO saluda');
g = await resume(6); ok(!!g, 'Volver tras 6 min fuera: SÍ saluda · ' + (g ? g.t : '')); await p.evaluate(() => window.__duna.holo.dismiss(true));
ok(!(await resume(30)), 'Volver tras 30 min pero habiendo saludado hace pocos segundos: NO (mínimo 60 s entre saludos)');
await p.evaluate(() => { localStorage.setItem('duna-holo:' + window.__duna.S.user.id, String(Date.now() - 120e3)); });
g = await resume(30); ok(!!g, 'Volver tras 30 min, pasado el minuto mínimo: SÍ saluda'); await p.evaluate(() => window.__duna.holo.dismiss(true));

// ===== 2) Tocar para cerrar =====
await p.evaluate(() => window.__duna.holo.show(new Date(), { preview: true })); await sleep(900);
const t0 = Date.now(); await p.click('.holo-card'); const gone2 = await waitGone(p, 2000); ok(gone2 >= 0 && gone2 < 700, `Tocar lo cierra enseguida (${gone2} ms)`);

// ===== 3) No bloquea la interfaz =====
await p.evaluate(() => window.__duna.holo.show(new Date(), { preview: true })); await sleep(1000);
const nb = await p.evaluate(() => { const hh = document.getElementById('holo-greet'), r = hh.querySelector('.holo-card').getBoundingClientRect(), tabs = document.querySelector('.tabs')?.getBoundingClientRect(); const top = document.elementFromPoint(innerWidth / 2, 60); return { wrapPE: getComputedStyle(hh).pointerEvents, topFree: !hh.contains(top), above: tabs ? r.bottom <= tabs.top + 1 : null, r: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], vw: innerWidth, vh: innerHeight }; });
ok(nb.wrapPE === 'none' && nb.topFree, 'Contenedor sin eventos de puntero y el resto de la pantalla (cabecera/lista) queda libre');
ok(nb.above !== false && nb.r[0] >= 0 && nb.r[2] <= nb.vw && nb.r[1] >= 0, `Tarjeta dentro de la pantalla y encima de la barra de pestañas · ${nb.r.join(',')} de ${nb.vw}x${nb.vh}`);
const tab0 = await p.evaluate(() => window.__duna.S.tab); await p.evaluate(() => document.querySelector('.tabs .tab:nth-child(2)')?.click()); await sleep(600);
ok(await p.evaluate(t => window.__duna.S.tab !== t, tab0), 'Con el holograma visible se puede cambiar de pestaña (no bloquea)');
await p.evaluate(() => { window.__duna.holo.dismiss(true); document.querySelector('.tabs .tab')?.click(); });

// ===== 4) Ajustes › IA DUNA =====
await openIA(p);
const sj = await p.evaluate(() => ({ holo: document.getElementById('ia-holo')?.checked, voz: document.getElementById('ia-holovoz')?.checked, prev: !!document.getElementById('ia-holo-prev') }));
ok(sj.holo === true && sj.voz === false && sj.prev, 'Ajustes › IA DUNA: «Saludo holograma» activo por defecto, «Saludo con voz» apagado, botón de vista previa · ' + JSON.stringify(sj));
await p.evaluate(() => document.getElementById('ia-holo')?.scrollIntoView({ block: 'center' })); await sleep(200); await p.screenshot({ path: OUT + '/ajustes-saludo-holograma.png' });
await p.click('#ia-holovoz'); await p.click('#ia-holo');
ok(await p.evaluate(() => window.__duna.S.prefs.ia.holoVoz === true && window.__duna.S.prefs.ia.holo === false), 'Los interruptores se guardan (voz = sí, holograma = no)');
await p.evaluate(() => { window.__duna.holo.reset(); }); await setClock(p, 9); await quitaSheets(p);
ok((await p.evaluate(() => window.__duna.holo.maybeGreet({ kind: 'cold' }))) === false && !(await holo(p)), 'Con «Saludo holograma» apagado no saluda');
await p.click('#ia-holo').catch(() => {});
await p.evaluate(() => { const S = window.__duna.S; S.prefs.ia = { ...S.prefs.ia, holo: true, holoVoz: false }; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); });
// vista previa desde Ajustes
await openIA(p);
iaReq.length = 0; await p.click('#ia-holo-prev'); g = await waitHolo(p, 4000); ok(!!g, 'Botón «Ver el saludo ahora» muestra el holograma'); ok(iaReq.length === 0, 'Sin voz: no se llamó al servidor de IA (0 peticiones)'); await p.evaluate(() => window.__duna.holo.dismiss(true));

// ===== 5) No saluda con un chat abierto (móvil) =====
await p.evaluate(() => { window.__duna.holo.reset(); document.querySelector('.tabs .tab')?.click(); }); await sleep(400);
await p.evaluate(() => document.querySelector('.chat-row[data-chat]:not(.ia-row)')?.click()); await sleep(900);
const inChat = await p.evaluate(() => !!window.__duna.S.current);
ok(inChat && (await p.evaluate(() => window.__duna.holo.maybeGreet({ kind: 'cold' }))) === false && !(await holo(p)), 'Con un chat abierto no se superpone al chat (espera)');
await p.close();

// ===== 6) Movimiento reducido =====
p = await newPage('Pixel 5', 20.0, { reduced: true }); await login(p); await quitaSheets(p); await needHolo(p);
await p.evaluate(() => { window.__duna.holo.reset(); window.__duna.holo.show(new Date(), { preview: true }); }); await sleep(900);
const rm = await p.evaluate(() => { const c = document.querySelector('.holo-card'), cs = getComputedStyle(c); return { op: cs.opacity, anim: cs.animationName, fx: getComputedStyle(document.querySelector('.holo-fx')).display, beam: getComputedStyle(document.querySelector('.holo-beam')).animationName, fig: getComputedStyle(document.querySelector('.holo-fig')).animationName }; });
ok(rm.op === '1' && rm.anim === 'none' && rm.fx === 'none' && rm.beam === 'none' && rm.fig === 'none', 'Movimiento reducido: tarjeta estática visible, sin partículas, haz ni parpadeo · ' + JSON.stringify(rm));
await p.screenshot({ path: OUT + '/movimiento-reducido.png' }); await p.close();

// ===== 7) Medidas y capturas (mañana/tarde/noche × celular y tableta, más otros tamaños y acentos) =====
const SIZES = [['phone', 'Pixel 5'], ['tablet', 'iPad Mini']];
for (const [tag, dev] of SIZES) {
  const q = await newPage(dev, 7.2); await login(q); await quitaSheets(q); await needHolo(q); await q.evaluate(() => { const S = window.__duna.S; S.prefs.accent = 'petroleo'; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); });
  for (const [hh, slot] of [[7.2, 'manana'], [14.5, 'tarde'], [21.3, 'noche']]) {
    await q.evaluate(hh => { const n = new Date(); n.setHours(Math.floor(hh), Math.round((hh % 1) * 60)); window.__duna.holo.show(n, { preview: true }); }, hh); await sleep(1500);
    await q.screenshot({ path: `${OUT}/${slot}-${tag}.png` }); await q.evaluate(() => window.__duna.holo.dismiss(true));
  }
  await q.close();
}
for (const [name, vp] of [['320x568', { width: 320, height: 568, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['iphone-notch', 'iPhone 13'], ['paisaje-844x390', { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['escritorio-1366', { width: 1366, height: 768 }]]) {
  const q = await newPage(vp, 21.3); await login(q); await quitaSheets(q); await needHolo(q);
  await q.evaluate(() => window.__duna.holo.show(new Date(), { preview: true })); await sleep(1500);
  const m = await q.evaluate(() => { const r = document.querySelector('.holo-card').getBoundingClientRect(), tabs = document.querySelector('.tabs')?.getBoundingClientRect(), vis = tabs && getComputedStyle(document.querySelector('.tabs')).display !== 'none'; return { r: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], vw: innerWidth, vh: innerHeight, tabTop: vis ? Math.round(tabs.top) : null, sw: document.querySelector('.holo-t').scrollWidth <= document.querySelector('.holo-t').clientWidth + 2 }; });
  ok(m.r[0] >= 0 && m.r[2] <= m.vw && m.r[1] >= 0 && m.r[3] <= m.vh && (m.tabTop == null || m.r[3] <= m.tabTop + 1), `${name}: tarjeta dentro de la pantalla y sin tapar la barra · ${JSON.stringify(m)}`);
  await q.screenshot({ path: `${OUT}/tamano-${name}.png` }); await q.close();
}
// acentos
for (const ac of ['oceano', 'coral', 'rosa']) {
  const q = await newPage('Pixel 5', 21.3); await login(q); await quitaSheets(q); await needHolo(q);
  await q.evaluate(a => { const S = window.__duna.S; S.prefs.accent = a; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); }, ac); await q.reload({ waitUntil: 'networkidle2' }); await q.waitForSelector('.chat-row[data-chat]', { timeout: 90000 }); await quitaSheets(q); await needHolo(q);
  await q.evaluate(() => window.__duna.holo.show(new Date(), { preview: true })); await sleep(1500); await q.screenshot({ path: `${OUT}/acento-${ac}.png` }); await q.evaluate(a => { const S = window.__duna.S; S.prefs.accent = 'petroleo'; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); }, ac); await q.close();
}
// ===== 8) Rendimiento: fotogramas con CPU 4× más lenta =====
const q = await newPage('Pixel 5', 21.3); await login(q); await quitaSheets(q); await needHolo(q); const cdp = await q.createCDPSession(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await q.evaluate(() => window.__duna.holo.show(new Date(), { preview: true })); await sleep(400);
const fps = await q.evaluate(() => new Promise(res => { let n = 0, worst = 0, last = performance.now(); const t0 = last; const f = t => { n++; worst = Math.max(worst, t - last); last = t; if (t - t0 < 2500) requestAnimationFrame(f); else res({ fps: Math.round(n / ((t - t0) / 1000)), worst: Math.round(worst) }); }; requestAnimationFrame(f); }));
ok(fps.fps >= 45, `Con CPU 4× más lenta: ${fps.fps} fps (peor fotograma ${fps.worst} ms)`); await q.close();
ok(errors.length === 0, 'Sin errores de JS ni de CSP' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await br.close(); console.log(fails ? `\n${fails} FALLAS` : '\nTODO OK'); process.exit(fails ? 1 : 0);
