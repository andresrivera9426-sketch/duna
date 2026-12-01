// Video de cámara grande (30 s 1080p, > 16 MB): se comprime en el teléfono y se envía; si el formato no se puede leer (HEVC sin decodificador),
// el error lo dice claro y la falta de miniatura nunca bloquea.  node tests/video-big.mjs [URL] [h264|hevc]
import puppeteer, { KnownDevices } from 'puppeteer-core';
const [BASE = 'http://localhost:8088/', which = 'h264'] = process.argv.slice(2);
const GROUP = '037bfbfb-a345-411b-a9a2-5c417bfd0b9c', FILE = new URL(`./fixtures/camara-1080p-30s-${which}.mp4`, import.meta.url).pathname;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
const errors = []; p.on('pageerror', e => errors.push(e.message));
await p.goto(BASE); await p.waitForSelector('#f-user', { visible: true });
await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(2500);
await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()));
await p.evaluate(id => { location.hash = '#/c/' + id; }, GROUP); await p.waitForSelector('#msg-input'); await sleep(2000);
const fc = p.waitForFileChooser(); await p.click('[aria-label="Adjuntar"]'); await sleep(400);
await p.evaluate(() => [...document.querySelectorAll('.att-item')].find(b => /Galer|Foto|Video/.test(b.textContent)).click());
await (await fc).accept([FILE]); await p.waitForSelector('#att-send');
const note = await p.$eval('.att-note', e => e.textContent); console.log('nota:', note);
ok(/comprime/.test(note), 'Antes de enviar avisa que lo comprimirá (pesa más de 16 MB)');
const t0 = Date.now(); await p.click('#att-send'); await sleep(1500);
ok(await p.evaluate(() => !!document.querySelector('#msgs .mrow.me:last-child .media.vid')), 'El video aparece de una en el chat (sin esperar miniatura)');
const sawZip = await p.waitForFunction(() => /Comprimiendo/.test(document.querySelector('#msgs .mrow.me:last-child')?.innerText || ''), { timeout: 15000 }).then(() => true, () => false);
const res = await p.waitForFunction(() => { const r = document.querySelector('#msgs .mrow.me:last-child'); if (!r) return null; if (r.querySelector('.retry')) return 'err:' + r.querySelector('.retry').innerText; if (!r.dataset.id.startsWith('tmp-') && !r.querySelector('.up-ov')) return 'ok'; return null; }, { timeout: 150000, polling: 500 }).then(h => h.jsonValue(), () => 'timeout');
console.log('resultado:', res, ((Date.now() - t0) / 1000).toFixed(1) + ' s');
if (which === 'h264') {
  ok(sawZip, 'Muestra "Comprimiendo…" en la burbuja');
  ok(res === 'ok', 'El video de 52 MB se comprimió y se envió');
  const md = await p.evaluate(() => { const id = document.querySelector('#msgs .mrow.me:last-child').dataset.id; const m = window.__duna.S.msgs.get(window.__duna.S.current).find(x => x.id === id); return m?.media; });
  console.log('media:', JSON.stringify({ size: md?.size, mime: md?.mime, w: md?.w, h: md?.h, dur: md?.dur, thumb: !!md?.thumb, zip: md?.zip }));
  ok(md && md.size <= 16 * 1048576, `Tamaño final ${(md?.size / 1048576).toFixed(1)} MB ≤ 16 MB`);
  ok(!!md?.thumb, 'Lleva miniatura');
} else {
  ok(res !== 'timeout', 'No se queda colgado');
  if (res.startsWith('err:')) ok(/máx\. 16 MB|HEVC|formato/.test(res), 'El error explica la causa (tamaño/formato): ' + res);
  else ok(true, 'Este navegador sí pudo leer HEVC y lo envió');
}
await p.screenshot({ path: `/workspace/duna-entrega/capturas/v111/video-grande-${which}.png` });
ok(!errors.length, 'Sin errores JS ' + errors.join(' | '));
await br.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
