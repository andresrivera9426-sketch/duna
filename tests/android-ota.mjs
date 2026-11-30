// Prueba de actualización web de la APK en el emulador. Uso: node tests/android-ota.mjs <paso> [captura.png]
//  estado     → versión web en uso, bundle activo, claves duna.ota.*
//  ajustes    → abre Ajustes y muestra la línea de versión (captura)
//  buscar     → pulsa "Buscar actualizaciones" en Ajustes y espera el resultado
//  frio       → cierra y abre la app (arranque en frío) y espera la lista
//  segundo    → manda la app a segundo plano 3 s y la vuelve a traer
import { adb, attach, waitFor, sleep, shot, PKG } from './android-cdp.mjs';
const [step, png] = process.argv.slice(2);
const st = async c => c.ev(`(async () => { const U = window.Capacitor.Plugins.CapacitorUpdater; const cur = await U.current(); const l = await U.list(); return { web: (document.querySelector('link[href^="styles.css"]')?.href || '').split('v=')[1], bundle: cur.bundle.id + ' ' + cur.bundle.version + ' ' + cur.bundle.status, native: cur.native, guardados: l.bundles.map(b => b.version + ':' + b.status).join(', '), ota: Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('duna.ota'))), pantalla: document.querySelector('.chat-row[data-chat]') ? 'lista' : document.querySelector('#f-user') ? 'login' : 'otra', toast: document.querySelector('.toast')?.textContent || null } })()`);
if (step === 'frio') { adb('shell am force-stop ' + PKG); await sleep(1200); adb(`shell am start -n ${PKG}/.MainActivity`); }
if (step === 'segundo') { adb('shell input keyevent KEYCODE_HOME'); await sleep(3000); adb(`shell am start -n ${PKG}/.MainActivity`); await sleep(2500); }
let c = await attach();
await waitFor(c, `!!document.querySelector('.chat-row[data-chat], #f-user')`, 40000).catch(async () => { await sleep(3000); c.close(); c = await attach(); await waitFor(c, `!!document.querySelector('.chat-row[data-chat], #f-user')`, 40000); });
if (step === 'ajustes' || step === 'buscar') {
  await c.ev(`document.querySelector('.sheet .x, .sheet-close')?.click(); document.querySelector('.rail-btn[title=Ajustes]').click()`);
  await waitFor(c, `/App /.test(document.querySelector('#app-ver')?.textContent || '')`, 15000);
  if (step === 'buscar') { await c.ev(`document.querySelector('#ota-check').click()`); await waitFor(c, `!/buscando|^$/.test(document.querySelector('#ota-check')?.nextSibling?.textContent ?? '') && !!document.querySelector('#ota-check')?.nextSibling?.textContent`, 90000).catch(() => {}); }
  await c.ev(`document.querySelector('#app-ver').scrollIntoView({ block: 'end' })`); await sleep(600);
  console.log('Ajustes →', await c.ev(`document.querySelector('#app-ver').textContent`));
}
if (step === 'frio') await sleep(1500);
console.log(JSON.stringify(await st(c), null, 1));
if (png) { shot(png); console.log('captura', png); }
c.close();
