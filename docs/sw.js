const V = 'duna-202611302359';
const CORE = ['./', 'index.html', 'app.js?v=202611302359', 'styles.css?v=202611302359', 'discover.css?v=202611302359', 'manifest.webmanifest', 'icons/logo.svg', 'icons/icon-192.png', 'fonts/jakarta-latin.woff2', ...["c/unidades-YRZTKLK6.js","c/registry-PNLSFMK4.js","c/g2048-KOTFOKD4.js","c/snake-T6MDHPWQ.js","c/memoria-QWLN7NEN.js","c/triqui-FXOFHYJ7.js","c/games-SVQOLQJB.js","c/chunk-UFA7EU63.js","c/moments-Y2FEFNPV.js","c/clima-YUOQ5YGX.js","c/divisas-HP6BMUSB.js","c/calc-NWD2ZLF4.js","c/jsQR-MGP4W3UG.js","c/qr-72QJSXON.js","c/festivos-A6HZPVCV.js","c/saber-LX2RZKXS.js","c/sismos-EFLBCBVX.js","c/ia-BITNWJET.js","c/reader-2IS4ZGQK.js","c/stories-X7NJJEAW.js","c/chunk-MRTLI6QI.js","c/news-TF3ZJEMA.js","c/videos-UQMCPWL3.js","c/radio-TBU2PT7T.js","c/clima-lite-C6ACLGCN.js","c/notas-VDB7FUMF.js","c/chunk-5BAQLS5C.js","c/extras-DMNGYDG7.js","c/composer-4H5ZNFPZ.js","c/docviewer-SBN2EVTY.js","c/ota-Z6BL3XTK.js","c/settings-VTG3GKR7.js","c/info-E24PKDCM.js","c/chat-KJPFSZGO.js","c/web-6AMRUYTZ.js","c/calls-OF7KWMNO.js","c/native-SIDUUR3N.js","c/chunk-3LLY66MV.js","c/share-NBHMPH44.js","c/chunk-NHVDC2UN.js","c/media-TB4CAPVE.js","c/mediaviewer-G4SREC7Z.js","c/communities-XL6E7CWY.js","c/newchat-EWBBUC3G.js","c/chunk-BRM7ATEU.js","c/chunk-TCKJYH7J.js","c/chunk-H545ATKK.js","c/chunk-D5BF4LOD.js","c/chunk-OUALONQB.js","c/chunk-ZJXN6WWN.js","c/chunk-SQTTAM4D.js","c/ui-I74WATN6.js","c/crypto-FKDGGCKF.js","c/state-CPS2JNP5.js","c/account-WM3XGQXX.js","c/chunk-7NZKZFLL.js","c/chunk-VHTQ7QNA.js","c/chunk-JWPGNVIR.js","c/chunk-26YWE4I6.js","c/chunk-CGOGBMS6.js","c/chunk-77V2J4KH.js","c/web-LDELJB4N.js","c/web-VRCPS6LK.js","c/web-OLIRERCE.js","c/chunk-7Z34NCMY.js","c/chunk-BTZZ4TZ7.js","c/chunk-HOZMONJC.js"]];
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
    let body = d.vo ? '① ' + (kind === 'image' ? 'Foto' : 'Video') + ' de una vista' : KIND[kind] ? KIND[kind] + (text ? ' ' + text : '') : (text || (d.enc ? '🔒 Nuevo mensaje cifrado' : 'Nuevo mensaje'));
    if (cfg.preview === false) body = 'Nuevo mensaje';
    if (d.ct && d.ct !== 'direct') body = (d.from || '') + ': ' + body;
    // Botón "Responder" donde el navegador admite acciones (Chrome Android/escritorio, Edge, Firefox). iOS no muestra acciones.
    const actions = !apple && 'actions' in Notification.prototype && d.chat ? [{ action: 'reply', title: 'Responder' }] : undefined;
    return self.registration.showNotification(d.title || 'DUNA', { ...opts, body: body.slice(0, 240), actions, timestamp: d.at ? d.at * 1000 : Date.now(), vibrate: [200, 100, 200] });
  })());
});
self.addEventListener('pushsubscriptionchange', () => {});
