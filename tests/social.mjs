// Redes en DUNA: enlace pegado en un chat → tarjeta con la red; al tocar → reproductor OFICIAL dentro de DUNA (iframe aislado),
// etiqueta "Puede incluir anuncios de la plataforma", datos + temas y resumen con IA DUNA. CSP sin violaciones.
// node tests/social.mjs [URL] [ia]
import puppeteer, { KnownDevices } from 'puppeteer-core';
const [BASE = 'http://localhost:8088/', withIA] = process.argv.slice(2);
const GROUP = '037bfbfb-a345-411b-a9a2-5c417bfd0b9c', D = '/workspace/duna-entrega/capturas/v111/redes';
const SAMPLES = [
  ['youtube', 'https://www.youtube.com/watch?v=jNQXAC9IVRw', 'https://www.youtube-nocookie.com/embed/jNQXAC9IVRw'],
  ['tiktok', 'https://www.tiktok.com/@scout2015/video/6718335390845095173', 'https://www.tiktok.com/player/v1/6718335390845095173'],
  ['kick', 'https://kick.com/xqc', 'https://player.kick.com/xqc'],
  ['facebook', 'https://www.facebook.com/facebook/videos/10153231379946729/', 'https://www.facebook.com/plugins/video.php?href='],
  ['instagram', 'https://www.instagram.com/p/DcpM33KtEqZ/', 'https://www.instagram.com/p/DcpM33KtEqZ/embed/captioned/'],
  ['x', 'https://x.com/jack/status/20', 'https://platform.twitter.com/embed/Tweet.html?id=20'],
];
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
import fs from 'node:fs'; fs.mkdirSync(D, { recursive: true });
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
const errors = [], csp = [];
p.on('pageerror', e => errors.push(e.message));
p.on('console', m => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text().slice(0, 200)); });
await p.evaluateOnNewDocument(() => document.addEventListener('securitypolicyviolation', e => (window.__csp ||= []).push(e.violatedDirective + ' ' + e.blockedURI)));
await p.goto(BASE); await p.waitForSelector('#f-user', { visible: true });
ok(!!(await p.$('meta[http-equiv="Content-Security-Policy"]')), 'La app lleva política CSP');
const pol = await p.$eval('meta[http-equiv="Content-Security-Policy"]', e => e.content);
ok(/script-src 'self' 'sha256-[^']+' https:\/\/andresrivera9426-sketch\.github\.io 'wasm-unsafe-eval';/.test(pol) && !/googlesyndication|doubleclick|adservice|'unsafe-eval'|script-src[^;]*https:(?!\/\/)/.test(pol), 'CSP: solo scripts propios (sin SDKs de anuncios ni eval)');
await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(2500);
await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
await p.evaluate(id => { location.hash = '#/c/' + id; }, GROUP); await p.waitForSelector('#msg-input'); await sleep(2500);
const stamp = Date.now().toString(36);
for (const [net, url, embed] of SAMPLES) {
  const have = await p.evaluate(u => !!document.querySelector(`#msgs a.lp.soc[href="${u}"]`), url);
  if (!have) {
    await p.evaluate(t => { const ta = document.querySelector('#msg-input'); ta.value = t; ta.dispatchEvent(new Event('input')); }, url);
    await sleep(300); await p.click('#send-btn');
  }
  const card = await p.waitForFunction(u => [...document.querySelectorAll('#msgs a.lp.soc')].find(a => a.getAttribute('href') === u && !a.closest('.mrow')?.dataset.id?.startsWith('tmp-')), { timeout: 30000 }, url).then(() => true, () => false);
  ok(card, `${net}: el enlace pegado se ve como tarjeta de ${net} en el chat`);
  if (!card) { console.log('   último mensaje:', await p.evaluate(() => document.querySelector('#msgs .mrow:last-child')?.innerHTML.slice(0, 400))); continue; }
  const cardTxt = await p.evaluate(u => document.querySelector(`#msgs a.lp.soc[href="${u}"]`).innerText.replace(/\n/g, ' | '), url); console.log('   tarjeta:', cardTxt);
  await p.evaluate(u => [...document.querySelectorAll(`#msgs a.lp.soc[href="${u}"]`)].pop().scrollIntoView({ block: 'center' }), url); await sleep(300);
  await p.evaluate(u => [...document.querySelectorAll(`#msgs a.lp.soc[href="${u}"]`)].pop().click(), url);
  const fr = await p.waitForSelector('.reader.rd-social .soc-player iframe', { timeout: 20000 }).then(() => true, () => false);
  const src = fr ? await p.$eval('.reader.rd-social .soc-player iframe', e => e.src) : '';
  ok(fr && src.startsWith(embed), `${net}: abre el reproductor oficial dentro de DUNA (${src.slice(0, 70)}…)`);
  ok(fr && await p.$eval('.reader.rd-social .soc-player iframe', e => e.getAttribute('sandbox').includes('allow-scripts') && !e.getAttribute('sandbox').includes('allow-top-navigation')), `${net}: iframe aislado (no puede sacar al usuario de DUNA)`);
  ok(/Puede incluir anuncios de la plataforma/.test(await p.$eval('.reader.rd-social', e => e.innerText)), `${net}: etiqueta "Puede incluir anuncios de la plataforma"`);
  await p.waitForFunction(() => !document.querySelector('.reader.rd-social .soc-info .spinner'), { timeout: 20000 }).catch(() => {});
  const info = await p.$eval('.reader.rd-social .soc-info', e => e.innerText.replace(/\n/g, ' | ')); console.log('   datos:', info.slice(0, 160));
  await sleep(net === 'youtube' ? 4000 : 2500);
  await p.screenshot({ path: `${D}/${net}-visor.png` });
  if (net === 'youtube' && withIA) {
    const b = await p.$('.reader.rd-social .rd-tools button');
    ok(!!b, 'Botón "Resumen y temas con IA DUNA"');
    if (b) { await b.click(); await sleep(800); const consent = await p.$('.sheet-wrap .btn.primary'); if (consent) await consent.click();
      const s = await p.waitForFunction(() => /Resumen de IA DUNA/.test(document.querySelector('.reader.rd-social .rd-sum')?.innerText || '') && document.querySelector('.reader.rd-social .rd-sum').innerText, { timeout: 40000 }).then(h => h.jsonValue(), () => '');
      if (!s) console.log('   rd-sum:', await p.evaluate(() => document.querySelector('.reader.rd-social .rd-sum')?.innerText), await p.evaluate(() => [...document.querySelectorAll('.sheet-wrap')].map(e => e.innerText.slice(0, 200)))); console.log('   IA:', String(s).replace(/\n/g, ' ').slice(0, 200)); ok(!!s, 'IA DUNA resume la publicación'); await p.screenshot({ path: `${D}/${net}-resumen-ia.png` }); }
  }
  await p.evaluate(() => document.querySelector('.reader.rd-social [aria-label="Volver"]').click()); await sleep(400);
}
await p.screenshot({ path: `${D}/chat-tarjetas.png` });
const v = await p.evaluate(() => window.__csp || []);
console.log('CSP:', JSON.stringify([...new Set(v)]).slice(0, 400), csp.slice(0, 3));
ok(!v.length, 'Sin violaciones de CSP');
ok(!errors.length, 'Sin errores JS ' + errors.join(' | '));
await br.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
