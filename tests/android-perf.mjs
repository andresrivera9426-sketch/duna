// Arranque en frío de la APK en el emulador: am start → pantalla útil (login o lista de chats) visible.
import fs from 'node:fs';
import { adb, attach, sleep, PKG } from './android-cdp.mjs';
const N = +(process.argv[2] || 5), TAG = process.argv[3] || 'apk', runs = [];
for (let i = 0; i < N; i++) {
  adb('shell am force-stop ' + PKG); await sleep(1500);
  const t0 = Date.now();
  adb(`shell am start -n ${PKG}/.MainActivity`);
  const c = await attach();
  let ready = null, page = null;
  while (Date.now() - t0 < 30000) { const v = await c.ev(`document.querySelector('.chat-row[data-chat], #f-submit') ? Math.round(performance.now()) : 0`).catch(() => 0); if (v) { ready = Date.now() - t0; page = v; break; } await sleep(30); }
  const nav = await c.ev(`(() => { const n = performance.getEntriesByType('navigation')[0] || {}; const fcp = performance.getEntriesByName('first-contentful-paint')[0]; return { dcl: Math.round(n.domContentLoadedEventEnd || 0), load: Math.round(n.loadEventEnd || 0), fcp: Math.round(fcp?.startTime || 0), screen: document.querySelector('.chat-row[data-chat]') ? 'lista' : 'login', v: (document.querySelector('link[href^="styles.css"]')?.href || '').split('v=')[1] } })()`);
  c.close(); runs.push({ toScreen: ready, pageReady: page, ...nav }); console.log(JSON.stringify(runs.at(-1)));
}
const med = a => { const s = a.filter(x => x != null).sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const res = { tag: TAG, device: 'Emulador Android 15 (x86_64, KVM)', medianas: Object.fromEntries(['toScreen', 'pageReady', 'dcl', 'load', 'fcp'].map(k => [k, med(runs.map(r => r[k]))])), runs };
console.log(JSON.stringify(res.medianas));
if (process.argv[4]) fs.writeFileSync(process.argv[4], JSON.stringify(res, null, 2));
