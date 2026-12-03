const V = 'duna-202612032020';
const CORE = ['./', 'index.html', 'app.js?v=202612032020', 'styles.css?v=202612032020', 'discover.css?v=202612032020', 'manifest.webmanifest', 'icons/logo.svg', 'icons/icon-192.png', 'fonts/jakarta-latin.woff2', ...["c/registry-UILKXXIN.js","c/g2048-IRXR37LU.js","c/snake-HMQXEY2A.js","c/memoria-MJN5ATFJ.js","c/triqui-7KH5AUZ4.js","c/games-QU6MF5CK.js","c/chunk-R66DAACB.js","c/moments-RD2K5P45.js","c/saber-FKCZGM6G.js","c/sismos-6SC5QBNP.js","c/pay-6F7QQZAT.js","c/traductor-AC4KXNY5.js","c/dividir-T75PWRWK.js","c/compras-E6JD35GH.js","c/reloj-L2GP75P2.js","c/unidades-77PEP7LZ.js","c/cine-63JWIL5Y.js","c/clima-lite-3UX7TBAP.js","c/clima-DIAY3GA6.js","c/divisas-HGRTJLAD.js","c/calc-NMVL5W3D.js","c/jsQR-HUGNTVNR.js","c/qr-IG6M674G.js","c/festivos-AAN4ZZIW.js","c/info-GIKFHAUF.js","c/chat-76YUUCWB.js","c/ia-5MAPM24D.js","c/reader-UUHAB6B3.js","c/stories-E35YPAOU.js","c/chunk-TFJWEY5B.js","c/videos-N5V6UMAK.js","c/radio-GV57Z3EU.js","c/tv-QGY2DEN4.js","c/docviewer-FFI7O3AA.js","c/voz-B5W6IUNZ.js","c/notifdiag-NHQ2O32O.js","c/news-XPFYFAXE.js","c/routine-D42RLU32.js","c/iaset-NMFV7RQY.js","c/ota-FVBB366X.js","c/settings-FBXI5AAL.js","c/newchat-SNVXORA4.js","c/extras-2OREJ4UN.js","c/predict-QKQ7NDBP.js","c/kit-7HJ44HBV.js","c/notas-76LRB3O6.js","c/chunk-WSS6RNW2.js","c/personal-OEBJRASC.js","c/composer-MZ4ZOR6J.js","c/web-Z247UMBC.js","c/calls-G4P3M2IW.js","c/native-F6Q3W6OD.js","c/chunk-WKYH43GY.js","c/download-ZSE4NQ37.js","c/share-F3VUQD3D.js","c/chunk-XYBI5ROR.js","c/media-BYME4KED.js","c/mediaviewer-VZEBYIRR.js","c/communities-NN2PRL3D.js","c/chunk-ZDBMO72B.js","c/chunk-TCKJYH7J.js","c/chunk-DIVW6WVA.js","c/chunk-RXAVQH7J.js","c/chunk-TNNITE4P.js","c/chunk-OYFNDS5N.js","c/chunk-ZET4JIMK.js","c/chunk-IH2JW5MI.js","c/ui-5X2OEE5K.js","c/crypto-FKDGGCKF.js","c/state-EJMSV5UN.js","c/account-UCWR4DXW.js","c/chunk-PJQZJ2TY.js","c/chunk-E63QHFFS.js","c/chunk-SQDDXG7I.js","c/chunk-B4GKJFXW.js","c/chunk-EZ3R2NCP.js","c/chunk-77V2J4KH.js","c/web-HYZBBPV4.js","c/web-7RFZU7GZ.js","c/web-BNW4VSOL.js","c/chunk-7DQ4MLZW.js","c/chunk-OBDVASP3.js","c/chunk-HOZMONJC.js"]];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(() => caches.match('index.html'))); return; }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok) { const cl = res.clone(); caches.open(V).then(c => c.put(e.request, cl)); } return res; })));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const chat = e.notification.data?.chat, reply = e.action === 'reply';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs[0];
    if (c) { c.focus(); if (chat) c.postMessage({ chat, reply }); return; }
    return self.clients.openWindow('./' + (chat ? '#/c/' + chat : ''));
  }));
});

// ===== Notificaciones push (app cerrada) =====
function kv(k) { return new Promise((res, rej) => { const r = indexedDB.open('duna', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onerror = () => rej(r.error); r.onsuccess = () => { try { const g = r.result.transaction('kv').objectStore('kv').get(k); g.onsuccess = () => res(g.result); g.onerror = () => rej(g.error); } catch (e) { rej(e); } }; }); }
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function decryptPush(d) {
  const priv = await kv('priv:' + d.uid); if (!priv) return null;
  const pub = await crypto.subtle.importKey('jwk', { ...d.pub, ext: true }, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, priv, 256);
  const hk = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  const te = new TextEncoder();
  const key = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: te.encode(d.chat), info: te.encode('duna-e2e-v1') }, hk, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(d.enc.iv) }, key, unb64(d.enc.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}
const KIND = { image: '📷 Foto', video: '🎬 Video', audio: '🎵 Audio', voice: '🎤 Nota de voz', document: '📄 Documento', location: '📍 Ubicación', contact: '👤 Contacto', poll: '📊 Encuesta', sticker: '✨ Sticker', gif: 'GIF' };
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'DUNA', body: e.data?.text() }; }
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // Safari (iPhone/iPad/Mac) revoca el permiso si un push no muestra notificación: allí se muestra siempre (silenciosa y breve si DUNA está en pantalla)
    const apple = /iPhone|iPad|iPod|Macintosh/.test(self.navigator.userAgent) && !/Chrome|Chromium|CriOS|Edg|Firefox|FxiOS/.test(self.navigator.userAgent);
    if (d.t === 'msg' && wins.some(w => w.focused && w.visibilityState === 'visible')) {
      if (!apple) return;
      await self.registration.showNotification(d.title || 'DUNA', { body: 'Mensaje nuevo', tag: 'duna-fg', silent: true, icon: 'icons/icon-192.png' });
      await new Promise(r => setTimeout(r, 1500));
      (await self.registration.getNotifications({ tag: 'duna-fg' })).forEach(n => n.close());
      return;
    }
    const cfg = (await kv('swcfg').catch(() => null)) || {};
    if (cfg.uid && d.uid && cfg.uid !== d.uid) return;
    const opts = { icon: 'icons/icon-192.png', badge: 'icons/badge.png', data: { chat: d.chat }, tag: d.chat || 'duna', renotify: true };
    if (d.t === 'call') {
      return self.registration.showNotification(d.title || 'DUNA', { ...opts, tag: 'call-' + d.chat, body: (d.kind === 'video' ? '📹 Videollamada entrante' : '📞 Llamada entrante') + (d.ct !== 'direct' ? ' · ' + d.from : ''), requireInteraction: true, vibrate: [400, 200, 400, 200, 400] });
    }
    let text = d.body || null, kind = d.kind;
    if (!text && d.enc && d.pub && cfg.preview !== false) { try { const p = await decryptPush(d); text = p?.b || null; } catch { text = null; } }
    let body = d.vo ? '① ' + (kind === 'image' ? 'Foto' : 'Video') + ' de una vista' : KIND[kind] ? KIND[kind] + (text ? (kind === 'document' ? ': ' : ' ') + text : '') : (text || (d.enc ? '🔒 Nuevo mensaje cifrado' : 'Nuevo mensaje'));
    if (d.fwd && !d.vo) body = '↪ Reenviado · ' + body;
    if (cfg.preview === false) body = 'Nuevo mensaje';
    if (d.ct && d.ct !== 'direct') body = (d.from || '') + ': ' + body;
    // Botón "Responder" donde el navegador admite acciones (Chrome Android/escritorio, Edge, Firefox). iOS no muestra acciones.
    const actions = !apple && 'actions' in Notification.prototype && d.chat ? [{ action: 'reply', title: 'Responder' }] : undefined;
    return self.registration.showNotification(d.title || 'DUNA', { ...opts, body: body.slice(0, 240), actions, timestamp: d.at ? d.at * 1000 : Date.now(), vibrate: [200, 100, 200] });
  })());
});
self.addEventListener('pushsubscriptionchange', () => {});
