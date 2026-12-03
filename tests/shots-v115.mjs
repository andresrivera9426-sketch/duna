// Capturas y métricas responsive del chat y el inicio/banner en varios tamaños. node tests/shots-v115.mjs <URL> <antes|despues>
import puppeteer from 'puppeteer-core'; import fs from 'node:fs';
const [URL = 'http://localhost:8088/', tag = 'despues'] = process.argv.slice(2);
const OUT = '/workspace/duna-entrega/capturas/v115'; fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VP = [
  ['360x740', { width: 360, height: 740, mobile: true, safe: [24, 0, 0, 0] }], ['390x844', { width: 390, height: 844, mobile: true, safe: [47, 0, 34, 0] }], ['430x932', { width: 430, height: 932, mobile: true, safe: [59, 0, 34, 0] }],
  ['768x1024', { width: 768, height: 1024, mobile: true, safe: [24, 0, 20, 0] }], ['1280x800', { width: 1280, height: 800, mobile: false, safe: [0, 0, 0, 0] }], ['1920x1080', { width: 1920, height: 1080, mobile: false, safe: [0, 0, 0, 0] }], ['landscape-844x390', { width: 844, height: 390, mobile: true, safe: [0, 47, 21, 47] }],
];
const GROUP = '037bfbfb-a345-411b-a9a2-5c417bfd0b9c';
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const res = {};
for (const [name, v] of VP.filter(([n]) => !process.env.ONLY || process.env.ONLY.split(',').includes(n))) {
  const ctx = await br.createBrowserContext(); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: v.width, height: v.height, deviceScaleFactor: 2, isMobile: v.mobile, hasTouch: v.mobile });
  await p.goto(URL, { waitUntil: 'networkidle2' }); await p.waitForSelector('#f-user'); await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
  await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 }); await sleep(2500);
  await p.evaluate(([t, r, b, l]) => { document.querySelectorAll('.sheet-wrap').forEach(x => x.remove()); const d = document.documentElement.style; d.setProperty('--safe-area-inset-top', t + 'px'); d.setProperty('--safe-area-inset-right', r + 'px'); d.setProperty('--safe-area-inset-bottom', b + 'px'); d.setProperty('--safe-area-inset-left', l + 'px'); const S = window.__duna.S; S.prefs.pushBannerOff = false; S.prefs.iaOk = S.prefs.iaOk2 = true; }, v.safe);
  const m = { vp: name };
  await p.evaluate(() => { location.hash = '#/'; }); await sleep(800);
  m.home = await p.evaluate(() => { const bn = document.querySelector('.push-banner'); const r = e => { const b = e?.getBoundingClientRect(); return b && { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom) }; };
    return { hscroll: document.documentElement.scrollWidth > innerWidth + 1, banner: r(bn), bannerText: bn?.innerText.slice(0, 60), bannerOverflow: bn ? bn.scrollWidth > bn.clientWidth + 1 : null, side: r(document.querySelector('.side')), iw: innerWidth }; });
  await p.screenshot({ path: `${OUT}/${tag}-${name}-inicio.png` });
  await p.evaluate(id => { location.hash = '#/c/' + id; }, GROUP); await p.waitForSelector('#msg-input'); await sleep(2500);
  const chatM = () => p.evaluate(() => { const r = e => { const b = e?.getBoundingClientRect(); return b && { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom) }; };
    const comp = document.querySelector('.comp-box, .composer, #composer'), ta = document.querySelector('#msg-input'), msgs = document.querySelector('#msgs'), send = document.querySelector('#send-btn'), head = document.querySelector('.conv-head');
    const last = [...document.querySelectorAll('#msgs .mrow')].pop(); const bub = [...document.querySelectorAll('#msgs .bubble')].map(b => b.getBoundingClientRect()); const widest = Math.max(0, ...bub.map(b => b.width));
    return { hscroll: document.documentElement.scrollWidth > innerWidth + 1, ih: innerHeight, vvh: Math.round(visualViewport.height), comp: r(comp), ta: r(ta), send: r(send), msgs: r(msgs), head: r(head), lastRow: r(last), widest: Math.round(widest), iw: innerWidth,
      sendInView: !!send && send.getBoundingClientRect().right <= innerWidth && send.getBoundingClientRect().bottom <= innerHeight + 1, lastVisible: last ? last.getBoundingClientRect().bottom <= (comp?.getBoundingClientRect().top ?? 1e9) + 2 : null }; });
  m.chat = await chatM(); await p.screenshot({ path: `${OUT}/${tag}-${name}-chat.png` });
  // Teclado abierto (simulado: la ventana visible se reduce ~45 %)
  const kh = Math.round(v.height * (v.width > v.height ? 0.55 : 0.6)); await p.setViewport({ width: v.width, height: kh, deviceScaleFactor: 2, isMobile: v.mobile, hasTouch: v.mobile });
  await p.focus('#msg-input'); await sleep(900); m.keyboard = await chatM(); await p.screenshot({ path: `${OUT}/${tag}-${name}-chat-teclado.png` });
  m.errs = errs; res[name] = m; await ctx.close();
}
fs.writeFileSync(`${OUT}/metricas-${tag}${process.env.ONLY ? '-parcial' : ''}.json`, JSON.stringify(res, null, 1)); await br.close();
for (const [k, m] of Object.entries(res)) console.log(k, 'inicio hscroll:', m.home.hscroll, 'banner:', JSON.stringify(m.home.banner), 'ovf:', m.home.bannerOverflow, '| chat hscroll:', m.chat.hscroll, 'sendInView:', m.chat.sendInView, 'lastVisible:', m.chat.lastVisible, 'widest/iw:', m.chat.widest + '/' + m.chat.iw, '| teclado sendInView:', m.keyboard.sendInView, 'comp:', JSON.stringify(m.keyboard.comp), 'vvh', m.keyboard.vvh, m.errs.length ? 'ERR ' + m.errs : '');
