// Inicia sesión en la APK del emulador con una cuenta de prueba (nunca usuarios reales).
import { attach, waitFor, sleep } from './android-cdp.mjs';
const U = process.env.A || 'prueba_ia_a_mwehcbaf', PASS = process.env.PASS || 'Duna-Prueba-2026!';
const c = await attach();
await waitFor(c, `!!document.querySelector('#f-user, .chat-row[data-chat]')`);
if (await c.ev(`!!document.querySelector('#f-user')`)) {
  for (const [sel, v] of [['#f-user', U], ['#f-pass', PASS]]) { await c.ev(`document.querySelector('${sel}').focus()`); await c.send('Input.insertText', { text: v }); }
  await c.ev(`document.querySelector('#f-submit').click()`);
}
const t = await waitFor(c, `!!document.querySelector('.chat-row[data-chat]:not(.ia-row)')`, 90000);
await sleep(1500);
// Hoja de desbloqueo de claves (si aparece) o permisos: se cierran
console.log('lista de chats en', t, 'ms', await c.ev(`document.querySelectorAll('.chat-row[data-chat]').length + ' chats; hojas abiertas: ' + document.querySelectorAll('.sheet').length`));
c.close();
