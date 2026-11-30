// Envía desde la APK (este dispositivo tiene su propia llave E2E) una foto y un video generados en el teléfono, por la interfaz (+ → Fotos y videos → Enviar).
import { attach, waitFor, sleep } from './android-cdp.mjs';
const c = await attach();
const gen = `(async () => {
  const cv = document.createElement('canvas'); cv.width = 4032; cv.height = 3024; const x = cv.getContext('2d');
  const g = x.createLinearGradient(0, 0, 4032, 3024); g.addColorStop(0, '#ff7a59'); g.addColorStop(0.5, '#7c5cff'); g.addColorStop(1, '#10b981'); x.fillStyle = g; x.fillRect(0, 0, 4032, 3024);
  for (let i = 0; i < 400; i++) { x.fillStyle = 'hsla(' + (i * 37 % 360) + ',80%,60%,.5)'; x.beginPath(); x.arc(Math.random() * 4032, Math.random() * 3024, 20 + Math.random() * 180, 0, 7); x.fill(); }
  x.fillStyle = '#fff'; x.font = 'bold 260px sans-serif'; x.fillText('DUNA 1.1.0', 600, 1600);
  const foto = new File([await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92))], 'foto-apk.jpg', { type: 'image/jpeg' });
  const vc = document.createElement('canvas'); vc.width = 640; vc.height = 360; const vx = vc.getContext('2d'); const st = vc.captureStream(25);
  const rec = new MediaRecorder(st, { mimeType: 'video/webm' }); const parts = []; rec.ondataavailable = e => parts.push(e.data); rec.start(250);
  const t0 = performance.now(); await new Promise(res => { const f = () => { const t = (performance.now() - t0) / 1000; vx.fillStyle = 'hsl(' + (t * 90 % 360) + ',70%,50%)'; vx.fillRect(0, 0, 640, 360); vx.fillStyle = '#fff'; vx.font = 'bold 64px sans-serif'; vx.fillText('Video ' + t.toFixed(1) + ' s', 120, 200); t < 4 ? requestAnimationFrame(f) : res(); }; f(); });
  rec.stop(); await new Promise(r => rec.onstop = r);
  const video = new File(parts, 'video-apk.webm', { type: 'video/webm' });
  window.__fx = [foto, video];
  const orig = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () { if (this.type === 'file' && window.__fxNext) { const dt = new DataTransfer(); dt.items.add(window.__fxNext); window.__fxNext = null; this.files = dt.files; this.onchange && this.onchange(); return; } return orig.call(this); };
  return [foto.size, video.size];
})()`;
console.log('generados (bytes):', await c.ev(gen));
for (const k of [0, 1]) {
  const n0 = await c.ev(`(window.__duna.S.msgs.get(window.__duna.S.current) || []).length`);
  await c.ev(`window.__fxNext = window.__fx[${k}]; document.querySelector('[aria-label="Adjuntar"]').click()`); await sleep(500);
  await c.ev(`[...document.querySelectorAll('.att-item')].find(b => /Fotos y videos/.test(b.textContent)).click()`);
  await waitFor(c, `!!document.querySelector('#att-send')`, 10000); await sleep(500);
  const t0 = Date.now(); await c.ev(`document.querySelector('#att-send').click()`);
  let vis = null, done = null, info = null;
  while (Date.now() - t0 < 120000) {
    const s = await c.ev(`(() => { const a = (window.__duna.S.msgs.get(window.__duna.S.current) || []).slice(${n0}).filter(m => m.sender_id === window.__duna.S.user.id && ['image','video'].includes(m.kind)); const m = a.at(-1); if (!m) return null; return { vis: !!document.querySelector('.mrow[data-id="' + m.id + '"] .media'), done: !m._pending && !String(m.id).startsWith('tmp-'), kind: m.kind, size: m.media?.size, pv: m.media?.pv_size || 0 }; })()`);
    if (s?.vis && vis == null) vis = Date.now() - t0;
    if (s?.done) { done = Date.now() - t0; info = s; break; }
    await sleep(60);
  }
  console.log(JSON.stringify({ archivo: k ? 'video-apk.webm' : 'foto-apk.jpg', t_visible: vis, t_listo: done, ...info }));
  await sleep(1500);
}
c.close(); process.exit(0);
