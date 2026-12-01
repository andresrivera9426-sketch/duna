// Video de cámara grande en el emulador (WebView real): se inyecta el archivo como "pegado" y se envía por el flujo normal.
// node tests/android-video.mjs [hevc|h264]
import fs from 'node:fs';
import { attach, waitFor, shot, sleep } from './android-cdp.mjs';
const which = process.argv[2] || 'hevc', GROUP = '037bfbfb-a345-411b-a9a2-5c417bfd0b9c';
const buf = fs.readFileSync(new URL(`./fixtures/camara-1080p-30s-${which}.mp4`, import.meta.url));
const D = '/workspace/duna-entrega/capturas/v111';
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const c = await attach();
await c.ev(`document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()); location.hash = '#/c/${GROUP}'; 1`);
await waitFor(c, `!!document.querySelector('#msg-input')`, 30000); await sleep(1500);
console.log('decodificador:', await c.ev(`(async () => { const v = document.createElement('video'); const r = await navigator.mediaCapabilities.decodingInfo({ type: 'file', video: { contentType: 'video/mp4; codecs="hvc1.1.6.L120.90"', width: 1920, height: 1080, bitrate: 12e6, framerate: 30 } }).catch(e => ({ e: e.message })); return JSON.stringify({ canPlay: v.canPlayType('video/mp4; codecs="hvc1.1.6.L120.90"'), mc: r, ua: navigator.userAgent.match(/Chrome\\/[\\d.]+/)?.[0] }); })()`));
await c.ev(`window.__vf = []; 1`);
const CH = 3 << 20;
for (let i = 0; i < buf.length; i += CH) await c.ev(`window.__vf.push(Uint8Array.from(atob('${buf.subarray(i, i + CH).toString('base64')}'), ch => ch.charCodeAt(0))); 1`);
await c.ev(`(() => { window.__f = new File(window.__vf, 'VID_20261130_185200.mp4', { type: 'video/mp4', lastModified: Date.now() }); window.__vf = null;
  const orig = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () { window.__hit = this.type; if (this.type !== 'file') return orig.call(this); HTMLInputElement.prototype.click = orig; const dt = new DataTransfer(); dt.items.add(window.__f); this.files = dt.files; this.dispatchEvent(new Event('change')); };
  document.querySelector('[aria-label="Adjuntar"]').click(); return 1; })()`);
await waitFor(c, `!!document.querySelector('.att-item')`, 10000); await sleep(400);
await c.ev(`window.__errs = []; addEventListener('unhandledrejection', e => __errs.push(String(e.reason))); [...document.querySelectorAll('.att-item')].find(b => /Fotos/.test(b.textContent)).click(); 1`); await sleep(3000); console.log('estado:', await c.ev(`JSON.stringify({ errs: __errs, hit: window.__hit, fsize: window.__f?.size, send: !!document.querySelector('#att-send'), sheets: document.querySelectorAll('.sheet-wrap').length })`));
await waitFor(c, `!!document.querySelector('#att-send')`, 30000);
const note = await c.ev(`document.querySelector('.att-note')?.textContent || ''`); console.log('nota:', note);
ok(/comprime/.test(note), 'Avisa que lo comprimirá (pesa más de 16 MB)');
shot(`${D}/video-emulador-${which}-1-previa.png`);
const t0 = Date.now(); await c.ev(`document.querySelector('#att-send').click(); 1`); await sleep(1500);
ok(await c.ev(`!!document.querySelector('#msgs .mrow.me:last-child .media.vid')`), 'El video aparece de una en el chat');
let sawZip = false, res = null; const tEnd = Date.now() + 240000;
while (Date.now() < tEnd && !res) {
  res = await c.ev(`(() => { const r = document.querySelector('#msgs .mrow.me:last-child'); if (!r) return null; if (/Comprimiendo/.test(r.innerText)) window.__zip = 1; if (r.querySelector('.retry')) return 'err:' + r.querySelector('.retry').innerText; if (!r.dataset.id.startsWith('tmp-') && !r.querySelector('.up-ov')) return 'ok'; return null; })()`);
  if (!sawZip) { sawZip = await c.ev(`!!window.__zip`); if (sawZip) shot(`${D}/video-emulador-${which}-2-comprimiendo.png`); }
  await sleep(700);
}
console.log('resultado:', res || 'timeout', ((Date.now() - t0) / 1000).toFixed(1) + ' s');
ok(!!res, 'No se queda colgado');
if (res === 'ok') {
  const md = JSON.parse(await c.ev(`(() => { const id = document.querySelector('#msgs .mrow.me:last-child').dataset.id; const m = window.__duna.S.msgs.get(window.__duna.S.current).find(x => x.id === id); return JSON.stringify(m?.media || {}); })()`));
  console.log('media:', JSON.stringify({ size: md.size, mime: md.mime, w: md.w, h: md.h, dur: md.dur, thumb: !!md.thumb, zip: md.zip }));
  ok(md.size <= 16 * 1048576, `Tamaño final ${(md.size / 1048576).toFixed(1)} MB ≤ 16 MB`);
} else if (res) ok(/máx\. 16|HEVC|formato/.test(res), 'Error claro: ' + res);
shot(`${D}/video-emulador-${which}-3-resultado.png`);
c.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
