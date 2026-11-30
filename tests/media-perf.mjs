// Mide multimedia en un chat real de prueba (perfil Pixel 5, CPU 4x, red 150 ms RTT · 6 Mbps bajada · 3 Mbps subida).
// Uso: node tests/media-perf.mjs <URL> <etiqueta> [subir=1] [salida.json]
//  - subida: foto 12 MP (1,2 MB), foto 12 MP (2,0 MB) y video 15 s 720p (4,3 MB) por la interfaz (Adjuntar → Fotos y videos → Enviar)
//    t_visible: desde Enviar hasta que la burbuja aparece en el chat · t_listo: hasta que el servidor confirma el mensaje
//  - apertura: chat abierto en frío (sin caché) y en caliente: tiempo a la primera miniatura real y bytes de multimedia descargados
import puppeteer, { KnownDevices } from 'puppeteer-core';
import fs from 'node:fs';
const [BASE = 'http://localhost:8088/', TAG = '', UPLOAD = '1', OUT] = process.argv.slice(2);
const U = process.env.A || 'prueba_ia_a_mwehcbaf', PEER = process.env.B || 'prueba_ia_b_mwehcbaf', PASS = process.env.PASS || 'Duna-Prueba-2026!';
const FX = new URL('./fixtures/', import.meta.url).pathname;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
const cdp = await p.createCDPSession(); await cdp.send('Network.enable');
const net = { latency: 150, downloadThroughput: 6e6 / 8, uploadThroughput: 3e6 / 8 };
await cdp.send('Network.emulateNetworkConditions', { offline: false, ...net });
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
const reqs = new Map(); let media = { bytes: 0, n: 0, on: false };
cdp.on('Network.requestWillBeSent', e => reqs.set(e.requestId, e.request.url));
cdp.on('Network.loadingFinished', e => { const u = reqs.get(e.requestId) || ''; if (media.on && /\/storage\/v1\/object\//.test(u)) { media.bytes += e.encodedDataLength; media.n++; } });
const errors = []; p.on('pageerror', e => errors.push(e.message));
await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#f-user', { visible: true });
await p.type('#f-user', U); await p.type('#f-pass', PASS); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(2500);
await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
const chatId = await p.evaluate(peer => [...window.__duna.S.chats.values()].find(c => c.type === 'direct' && window.__duna.S.profiles.get(c.other_id)?.username === peer)?.id, PEER);
if (!chatId) throw new Error('No encuentro el chat directo con ' + PEER);
const openChat = async () => { const t0 = Date.now(); await p.tap(`.chat-row[data-chat="${chatId}"]`); await p.waitForSelector('#msgs', { visible: true }); return t0; };
const out = { tag: TAG, url: BASE, red: '150 ms RTT · 6 Mbps bajada · 3 Mbps subida · CPU 4x (Pixel 5)', chat: 'directo cifrado E2E', subidas: [], apertura: {} };
if (UPLOAD === '1') {
  await openChat(); await sleep(2500);
  for (const f of ['foto-12mp.jpg', 'foto2-12mp.jpg', 'video-15s-720p.mp4']) {
    const before = await p.evaluate(id => (window.__duna.S.msgs.get(id) || []).length, chatId);
    const fc = p.waitForFileChooser({ timeout: 15000 });
    await p.click('[aria-label="Adjuntar"]'); await sleep(400);
    await p.evaluate(() => [...document.querySelectorAll('.ctx-item, .att-item, button')].find(b => /Fotos y videos|Galería/.test(b.textContent))?.click());
    await (await fc).accept([FX + f]);
    await p.waitForSelector('#att-send', { visible: true }); await sleep(600);
    const t0 = Date.now(); await p.click('#att-send');
    let tVis = null, tDone = null, info = null;
    while (Date.now() - t0 < 240000) {
      const st = await p.evaluate((id, n) => { const a = window.__duna.S.msgs.get(id) || []; const nw = a.slice(n).filter(m => m.sender_id === window.__duna.S.user.id && ['image', 'video'].includes(m.kind)); const m = nw.at(-1); if (!m) return null;
        const row = document.querySelector(`.mrow[data-id="${m.id}"] .media`); return { vis: !!row, done: !m._pending && !!m.media?.path && !String(m.id).startsWith('tmp-'), size: m.media?.size, pv: m.media?.pv_size || 0, kind: m.kind, w: m.media?.w, h: m.media?.h, mime: m.media?.mime }; }, chatId, before);
      if (st?.vis && tVis == null) tVis = Date.now() - t0;
      if (st?.done) { tDone = Date.now() - t0; info = st; break; }
      await sleep(50);
    }
    out.subidas.push({ archivo: f, original: fs.statSync(FX + f).size, t_visible: tVis, t_listo: tDone, subido: info ? info.size + info.pv : null, ...info });
    console.log(JSON.stringify(out.subidas.at(-1))); await sleep(1500);
  }
}
for (const mode of ['frio', 'caliente']) {
  if (mode === 'frio') { await cdp.send('Network.clearBrowserCache'); await p.evaluate(async () => { for (const k of await caches.keys()) if (/media/.test(k)) await caches.delete(k); }); }
  await p.goto(BASE, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(3000);
  await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
  media = { bytes: 0, n: 0, on: true };
  const t0 = await openChat();
  let first = null, all = null;
  while (Date.now() - t0 < 60000) {
    const st = await p.evaluate(() => { const vh = innerHeight; const imgs = [...document.querySelectorAll('#msgs .media')].filter(b => { const r = b.getBoundingClientRect(); return r.bottom > 0 && r.top < vh; });
      const ok = b => { const i = b.querySelector('img'); return (i && i.complete && i.naturalWidth > 0) || (b.classList.contains('vid') && !!b.querySelector('.vplay')); };
      return { n: imgs.length, loaded: imgs.filter(ok).length }; });
    if (st.loaded > 0 && first == null) first = Date.now() - t0;
    if (st.n > 0 && st.loaded === st.n) { all = Date.now() - t0; break; }
    await sleep(30);
  }
  await sleep(4000); media.on = false;
  out.apertura[mode] = { t_primera_miniatura: first, t_visibles_cargadas: all, bytes_multimedia: media.bytes, peticiones: media.n };
  console.log(mode, JSON.stringify(out.apertura[mode]));
}
out.errores = errors;
if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 2));
await br.close();
