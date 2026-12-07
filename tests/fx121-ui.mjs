// UI/E2E v121: stickers orgánicos (contorno irregular, sombreado), efectos DISTINTOS (cada uno con su cámara/partículas),
// emojis grandes vivos (1–3 emojis, uno por capa, con su propio gesto), selector de emojis redondo. Capturas + video demo.
// node tests/fx121-ui.mjs [URL]
import puppeteer, { KnownDevices } from 'puppeteer-core'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const URL = process.argv[2] || 'http://localhost:8088/'; const OUT = '/workspace/duna-entrega/capturas/v121-stickers'; fs.mkdirSync(OUT, { recursive: true });
const A = process.env.A || 'prueba_ia_a_mwehcbaf', B = process.env.B || 'prueba_ia_b_mwehcbaf', PASS = process.env.PASS || 'Duna-Prueba-2026!';
const sleep = ms => new Promise(r => setTimeout(r, ms)); let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] }); const errors = [];
async function login(u) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); await p.emulate(KnownDevices['Pixel 5']);
  p.on('pageerror', e => errors.push(u.slice(-4) + ' ' + e.message)); p.on('console', m => { if (m.type() === 'error' && /Content Security/.test(m.text())) errors.push(m.text()); });
  await p.goto(URL, { waitUntil: 'networkidle2' }); await p.waitForSelector('#f-user'); await p.type('#f-user', u); await p.type('#f-pass', PASS); await p.click('#f-submit');
  await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 }); await sleep(1500); await p.evaluate(() => { document.querySelectorAll('.sheet-wrap').forEach(x => x.remove()); const f = window.__duna.S.prefs.fx || {}; window.__duna.S.prefs.fx = { ...f, age18: true, show18: true, snd: false, vib: false }; }); return p;
}
const pa = await login(A), pb = await login(B);
const direct = await pa.evaluate(() => [...window.__duna.S.chats.values()].find(c => c.type === 'direct' && c.other_id)?.id);
for (const p of [pa, pb]) { await p.evaluate(id => { location.hash = '#/c/' + id; }, direct); await p.waitForSelector('#msg-input'); await sleep(1500); }
const frames = []; const cdp = await pa.createCDPSession(); cdp.on('Page.screencastFrame', async f => { frames.push({ d: f.data, t: f.metadata.timestamp }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 1, maxWidth: 393 * 2, maxHeight: 851 * 2 });
const panelOpen = () => pa.$eval('#pk-wrap', e => e.offsetParent != null).catch(() => false);
const openPanel = async () => { if (!(await panelOpen())) { await pa.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(x => x.remove())); await pa.click('.emoji-btn'); await pa.click('.ep-tabs button[data-t="sticker"]'); await pa.waitForSelector('#pk-wrap .pk-s'); } await sleep(400); };
const closePanel = async () => { if (await panelOpen()) await pa.evaluate(() => document.querySelector('.emoji-btn').click()); await sleep(500); };
// 1) panel: contorno orgánico (turbulencia) en el arte
await openPanel(); await pa.click('.pk-chips button[data-pk="x-memes"]'); await sleep(1300); await pa.screenshot({ path: OUT + '/panel-memes-organicos.png' });
const svg = await pa.$eval('#pk-grid img', i => decodeURIComponent(i.src.split(',')[1])); ok(/feTurbulence/.test(svg) && /feDisplacementMap/.test(svg) && /filter="url\(#o\)"/.test(svg), 'Panel: contorno de sticker irregular (hecho a mano) y sombreado suave');
const rad = await pa.$eval('.pk-s', b => getComputedStyle(b).borderTopLeftRadius); ok(/%/.test(rad), 'Casillas del panel redondeadas/orgánicas (' + rad + ')');
// 2) efectos distintos: un cuadro a mitad de cada efecto
const SHOW = [['frutas', 'lulo'], ['x-rumba', 'x-unay'], ['x-real', 'x-estoybien'], ['x-memes', 'x-mente'], ['x-real', 'x-quincena'], ['x-real', 'x-lunes'], ['x-real', 'x-visto'], ['x-memes', 'x-nojodan'], ['x-real', 'x-dieta'], ['x-rumba', 'x-brindis']];
const got = []; fs.mkdirSync('/tmp/v121/fx', { recursive: true });
for (const [pk, id] of SHOW) {
  await openPanel(); await pa.click(`.pk-chips button[data-pk="${pk}"]`); await sleep(600); await pa.click(`.pk-s[data-stk="${id}"]`); await sleep(950);
  const st = await pa.evaluate(() => { const L = window.__duna.fxLog || []; const c = document.querySelector('#conv'); return { fx: L.at(-1)?.id, cam: c.getAnimations().length, tr: getComputedStyle(c).transform !== 'none' || getComputedStyle(c).filter !== 'none' }; });
  await pa.screenshot({ path: `/tmp/v121/fx/${got.length}.png` }); got.push({ id, ...st }); await sleep(2600);
}
ok(new Set(got.map(g => g.fx)).size === SHOW.length, 'Cada sticker dispara un efecto distinto: ' + got.map(g => g.id + '→' + g.fx).join(', '));
ok(got.filter(g => g.cam > 0 || g.tr).length >= 6, `Movimiento de pantalla propio en ${got.filter(g => g.cam > 0 || g.tr).length}/${got.length} a mitad del efecto (otros ya terminaron su golpe)`);
const sent = await pa.evaluate(n => [...window.__duna.S.msgs.get(window.__duna.S.current)].slice(-n).map(m => ({ id: m.id, body: m.body, stk: m.meta?.stk, fx: m.meta?.fx })), SHOW.length);
ok(sent.every(m => m.stk && m.fx && m.body), 'Viajan como emoji + meta {stk, fx}'); console.log('ids', sent.map(m => m.id).join(','));
// 3) emojis grandes vivos
await closePanel();
const sendText = async t => { await pa.click('#msg-input'); await pa.type('#msg-input', t); await pa.click('#send-btn'); await sleep(700); };
await sendText('😂'); await sleep(2600); await sendText('❤️🔥'); await sleep(2600); await sendText('😭😴😡'); await sleep(450);
await pa.screenshot({ path: OUT + '/emojis-grandes-entrando.png' }); await sleep(1100); await pa.screenshot({ path: OUT + '/emojis-grandes-vivos.png' });
const em = await pa.evaluate(() => [...document.querySelectorAll('#msgs .aemo')].slice(-3).map(e => ({ n: e.querySelectorAll('.eo').length, fs: Math.round(parseFloat(getComputedStyle(e).fontSize)), kinds: [...e.querySelectorAll('.eo')].map(o => o.dataset.ea + ':' + getComputedStyle(o.firstChild).animationName).join(' ') })));
ok(em.length === 3 && em[0].n === 1 && em[1].n === 2 && em[2].n === 3 && em[0].fs > em[1].fs && em[1].fs > em[2].fs, 'Tamaño según cantidad (1 > 2 > 3 emojis): ' + JSON.stringify(em));
ok(new Set(em.flatMap(e => e.kinds.split(' ').map(k => k.split(':')[1]))).size >= 5, 'Cada emoji con su propio gesto (risa, latido, llama, llanto, sueño, rabia…)');
await pa.evaluate(() => [...document.querySelectorAll('#msgs .aemo')].pop().click()); await sleep(60); ok(await pa.evaluate(() => [...document.querySelectorAll('#msgs .aemo')].pop().classList.contains('rp')), 'Tocar el emoji repite la animación'); await sleep(1500);
// 4) selector de emojis: botones redondos
await pa.click('.emoji-btn'); await sleep(400); await pa.evaluate(() => document.querySelector('.ep-tabs button[data-t="emoji"]')?.click()); await sleep(600);
const eb = await pa.$eval('.eg button', b => getComputedStyle(b).borderTopLeftRadius).catch(() => ''); ok(/%/.test(eb), 'Selector de emojis con botones redondeados (' + eb + ')'); await pa.screenshot({ path: OUT + '/selector-emojis.png' });
await pa.evaluate(() => document.querySelector('.emoji-btn').click()); await sleep(400);
await cdp.send('Page.stopScreencast');
// 5) B recibió los efectos
await sleep(1500); const LB = await pb.evaluate(() => (window.__duna.fxLog || []).filter(x => x.from === 'recv').map(x => x.id)); ok(new Set(LB).size >= 6, 'B recibe los efectos (distintos: ' + [...new Set(LB)].join(', ') + ')'); await pb.screenshot({ path: OUT + '/recibe-b.png' });
// composición lado a lado (2 filas × 5)
const lbl = got.map((g, i) => `[${i}:v]scale=393:-1,drawtext=text='${g.id} - ${g.fx}':x=12:y=h-46:fontsize=24:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=8[v${i}]`).join(';');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...got.flatMap((_, i) => ['-i', `/tmp/v121/fx/${i}.png`]), '-filter_complex', `${lbl};${got.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${got.length}:layout=${got.map((_, i) => `${i % 5 === 0 ? '0' : Array.from({ length: i % 5 }, (_, k) => 'w' + k).join('+')}_${i < 5 ? '0' : 'h0'}`).join('|')}`, OUT + '/efectos-lado-a-lado.png']);
ok(fs.existsSync(OUT + '/efectos-lado-a-lado.png'), 'Composición de efectos lado a lado: ' + OUT + '/efectos-lado-a-lado.png');
// video
fs.rmSync('/tmp/v121/vid', { recursive: true, force: true }); fs.mkdirSync('/tmp/v121/vid', { recursive: true });
let list = ''; frames.forEach((f, i) => { fs.writeFileSync(`/tmp/v121/vid/${String(i).padStart(5, '0')}.jpg`, Buffer.from(f.d, 'base64')); const d = i + 1 < frames.length ? Math.max(.016, frames[i + 1].t - f.t) : .5; list += `file '${String(i).padStart(5, '0')}.jpg'\nduration ${d.toFixed(3)}\n`; });
fs.writeFileSync('/tmp/v121/vid/list.txt', list);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', '/tmp/v121/vid/list.txt', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT + '/demo-v121.mp4']);
const sz = fs.statSync(OUT + '/demo-v121.mp4').size; ok(sz > 50000, `Video demo: ${OUT}/demo-v121.mp4 (${(sz / 1048576).toFixed(1)} MB, ${frames.length} cuadros)`);
ok(errors.length === 0, 'Sin errores de página ni de CSP' + (errors.length ? ': ' + errors.join(' | ') : ''));
await br.close(); console.log(fails ? `\n${fails} FALLOS` : '\nTODO OK'); process.exit(fails ? 1 : 0);
