// Toca en la app (emulador) los enlaces de la APK enviados al grupo "Prueba IA" y registra qué pasa:
// lector abierto, hoja de descarga, descarga en curso, instalador.  node tests/android-apk-link.mjs <etiqueta> [vista|directo] [auto]
import { adb, attach, sleep, waitFor, shot, PKG } from './android-cdp.mjs';
const [tag = 'prueba', which = 'vista', auto = ''] = process.argv.slice(2);
const OUT = '/workspace/duna-entrega/capturas/v111/apk-enlace/';
adb(`shell am start -n ${PKG}/.MainActivity`); await sleep(1500);
const c = await attach(40000);
await waitFor(c, `!!document.querySelector('.chat-row[data-chat]')`, 60000);
const bundle = await c.ev(`[...document.scripts].map(s=>s.src).join(' ') + ' ' + (localStorage.getItem('duna-ota-v')||'')`).catch(() => '');
await sleep(2500); await c.ev(`document.querySelectorAll('.sheet-wrap').forEach(s => s.remove())`);
await c.ev(`location.hash = '#/c/037bfbfb-a345-411b-a9a2-5c417bfd0b9c'`);
await waitFor(c, `[...document.querySelectorAll('#msgs a[href*="drive"]')].length >= 2`, 30000);
const sel = which === 'vista' ? 'a[href*="/file/d/"]' : which === 'firmado' ? 'a[href*="prueba-instalacion"]' : 'a[href*="usercontent"]';
const r = await c.ev(`(() => { const a = [...document.querySelectorAll('#msgs ${sel}')].pop(); a.scrollIntoView({block:'center'}); const b = a.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, dpr: devicePixelRatio, href: a.href }; })()`);
await sleep(600); await c.ev(`document.querySelectorAll('.sheet-wrap').forEach(s => s.remove())`);
const r2 = await c.ev(`(() => { const a = [...document.querySelectorAll('#msgs ${sel}')].pop(); const b = a.getClientRects()[0]; return { x: b.x + Math.min(20, b.width / 2), y: b.y + b.height / 2 }; })()`);
for (const type of ['mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x: r2.x, y: r2.y, button: 'left', clickCount: 1 }); // toque real (evento de confianza) en el WebView
console.log('tocado', r.href);
await waitFor(c, `!!document.querySelector('.dl-sheet, .reader .rd-wrap')`, 25000).catch(() => {}); await sleep(800);
const state = await c.ev(`({ lector: !!document.querySelector('.reader'), lectorTexto: (document.querySelector('.reader .rd-body')?.innerText || '').slice(0, 160), hojaDescarga: !!document.querySelector('.dl-sheet'), hojaTexto: (document.querySelector('.dl-sheet')?.innerText || '').slice(0, 200) })`);
console.log(JSON.stringify(state));
shot(OUT + tag + '-1-tocar.png');
if (auto && state.hojaDescarga) {
  await c.ev(`document.querySelector('#dl-go').click()`); await sleep(2500); shot(OUT + tag + '-2-progreso.png');
  const prog = await c.ev(`document.querySelector('.dl-toast')?.innerText || ''`).catch(() => ''); console.log('progreso:', JSON.stringify(prog));
  for (let i = 0; i < 40; i++) { await sleep(1500); const f = adb('shell dumpsys window | grep -E "mCurrentFocus|mFocusedApp" | head -2'); if (/packageinstaller|permissioncontroller|settings/i.test(f)) { console.log('foco:', f.replace(/\s+/g, ' ')); break; } }
  shot(OUT + tag + '-3-final.png');
}
console.log('bundle:', bundle);
console.log('descargas app:', adb(`shell ls -l /sdcard/Android/data/${PKG}/files/Download/ 2>/dev/null || true`));
console.log('descargas públicas:', adb(`shell ls -l /sdcard/Download/ 2>/dev/null || true`));
c.close(); process.exit(0);
