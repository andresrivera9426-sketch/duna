const V = 'duna-202612010220';
const CORE = ['./', 'index.html', 'app.js?v=202612010220', 'styles.css?v=202612010220', 'discover.css?v=202612010220', 'manifest.webmanifest', 'icons/logo.svg', 'icons/icon-192.png', 'fonts/jakarta-latin.woff2', ...["c/moments-M6HPWUEM.js","c/sismos-K42S5OT4.js","c/unidades-HLFAQR4G.js","c/registry-AYJ3X6HD.js","c/g2048-5HLSO37V.js","c/snake-R3FAQUXU.js","c/memoria-AYOYON22.js","c/triqui-WVCZ4SBK.js","c/games-P7BPQXPP.js","c/chunk-Q2ADEWNV.js","c/clima-lite-GJ7YLGW4.js","c/clima-M2QARAZA.js","c/divisas-5IVNF2XV.js","c/calc-QDPNAEBQ.js","c/jsQR-HUGNTVNR.js","c/qr-FPB3OSWV.js","c/festivos-4YBUJDNP.js","c/saber-AZHT56BA.js","c/chat-DZHLWET3.js","c/ia-RE6APLDG.js","c/reader-RIGPBW2R.js","c/stories-UIDWI5UA.js","c/chunk-BQY7YHSN.js","c/videos-345MEQ4I.js","c/radio-UURD2RWB.js","c/tv-GDNOWHQ5.js","c/cine-ZIMGSDMI.js","c/voz-2PYRD4MU.js","c/notifdiag-PV6T5FDS.js","c/news-2MO6JOPR.js","c/routine-EDTSDVRH.js","c/iaset-YPORYBSL.js","c/ota-MJY4OQ4K.js","c/settings-S6B72GGU.js","c/info-WK3E63DJ.js","c/newchat-E2PDI7GF.js","c/extras-TLNODR4F.js","c/predict-QKQ7NDBP.js","c/kit-YPH4RRCQ.js","c/notas-77AI4BQ6.js","c/chunk-S722AP3N.js","c/composer-KMK77MNA.js","c/docviewer-6SOZJFST.js","c/web-Z247UMBC.js","c/calls-BNAJYHZA.js","c/native-GZXTVCOY.js","c/chunk-WKYH43GY.js","c/download-UY3VUBH5.js","c/share-2AAA4O2U.js","c/chunk-6COPBTFN.js","c/media-BYME4KED.js","c/mediaviewer-XKIS6TFQ.js","c/communities-4OJJGWQG.js","c/chunk-PZ4IZDOB.js","c/chunk-TCKJYH7J.js","c/chunk-DIVW6WVA.js","c/chunk-GH6A2XSH.js","c/chunk-UPTS7ZPE.js","c/chunk-RB2EYXYX.js","c/chunk-NZRSOAQK.js","c/ui-NIL7LSNU.js","c/crypto-FKDGGCKF.js","c/state-EJMSV5UN.js","c/account-GO3LMQNM.js","c/chunk-GDTS7KJY.js","c/chunk-E63QHFFS.js","c/chunk-USDHKPRK.js","c/chunk-B4GKJFXW.js","c/chunk-EZ3R2NCP.js","c/chunk-77V2J4KH.js","c/web-HYZBBPV4.js","c/web-7RFZU7GZ.js","c/web-BNW4VSOL.js","c/chunk-7DQ4MLZW.js","c/chunk-OBDVASP3.js","c/chunk-HOZMONJC.js"]];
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
