const V = 'duna-202612050035';
const CORE = ['./', 'index.html', 'app.js?v=202612050035', 'styles.css?v=202612050035', 'discover.css?v=202612050035', 'manifest.webmanifest', 'icons/logo.svg', 'icons/icon-192.png', 'fonts/jakarta-latin.woff2', ...["c/moments-NGXJB4VT.js","c/reloj-L2GP75P2.js","c/unidades-77PEP7LZ.js","c/registry-ARBG7X5U.js","c/g2048-T7UDBLIP.js","c/snake-GD3B5VZX.js","c/memoria-4DQ4PIGR.js","c/triqui-A7J6TGES.js","c/games-ATQK54GA.js","c/chunk-R4BYIAOR.js","c/qr-5IHYVCVQ.js","c/festivos-AAN4ZZIW.js","c/saber-FAL6SGWJ.js","c/sismos-X6QZWBZM.js","c/pay-ZMPHXC4C.js","c/traductor-AZ2MCCX2.js","c/dividir-T75PWRWK.js","c/compras-TKKSBIOX.js","c/radio-IY2JH6U2.js","c/tv-WUOY3GM6.js","c/cine-P32TIYAJ.js","c/clima-lite-LH3MBSXH.js","c/clima-5ZIEFDHF.js","c/divisas-HGRTJLAD.js","c/calc-6RHWOAZL.js","c/jsQR-MGP4W3UG.js","c/gallery-N5IWSNDV.js","c/settings-BGJZBJRY.js","c/info-5XXJ57CZ.js","c/chat-NIIZ5UN3.js","c/ia-UPUZRDQC.js","c/reader-NOCKFY3T.js","c/stories-QDWDKFFC.js","c/chunk-YEHKRCFD.js","c/videos-X2UN4S4B.js","c/notifdiag-BNC7MQL6.js","c/news-IIBV4Z4B.js","c/routine-ZIPFWTQR.js","c/holograma-TK57OSMP.js","c/iaset-JAWXBWMS.js","c/fxset-5DQI6GGS.js","c/ytset-6HFVUYVI.js","c/ota-D5ZBZYR4.js","c/kit-LPCD6FWC.js","c/notas-W7ET3BD3.js","c/chunk-ROKIESSA.js","c/personal-SVVFIZIW.js","c/stickerpanel-SUGBS657.js","c/composer-4UAT4OGQ.js","c/docviewer-27F6J5FQ.js","c/voz-2V2KS4VP.js","c/engine-JKEKQYYC.js","c/packs-G5QE4CU2.js","c/chunk-HBLJW3PV.js","c/mediaviewer-VZEBYIRR.js","c/communities-NSN6CCM3.js","c/newchat-SSLQGQCX.js","c/extras-I7DV4ZDL.js","c/chunk-LODZDKBA.js","c/chunk-ADGON67G.js","c/chunk-TCKJYH7J.js","c/predict-XGSJGGPC.js","c/picker-O3GSV6LM.js","c/web-OLIRERCE.js","c/web-6AMRUYTZ.js","c/calls-YU4PL7EW.js","c/native-ALJIQTAU.js","c/chunk-3LLY66MV.js","c/chunk-7Z34NCMY.js","c/download-XYFRK4KT.js","c/share-UHPVEMNG.js","c/chunk-3W7YQ7FX.js","c/media-GMVMKOMN.js","c/chunk-CFTIEN5B.js","c/sound-IDU25U6Q.js","c/chunk-6PTU6VFE.js","c/chunk-QKQC7O4F.js","c/chunk-IW2RYAPB.js","c/chunk-LEF4IPP7.js","c/chunk-TMSUY4PA.js","c/chunk-TDCD2OVG.js","c/chunk-L2O6IO24.js","c/ui-5X2OEE5K.js","c/crypto-FKDGGCKF.js","c/autofix-4R46UFXE.js","c/chunk-FGW3M7EO.js","c/state-KHFT7MUN.js","c/account-OEATNHEW.js","c/chunk-DFPUO4K5.js","c/chunk-VHTQ7QNA.js","c/chunk-SQDDXG7I.js","c/chunk-OV7Z3LX6.js","c/chunk-CGOGBMS6.js","c/chunk-77V2J4KH.js","c/web-LDELJB4N.js","c/web-VRCPS6LK.js","c/chunk-BTZZ4TZ7.js","c/chunk-HOZMONJC.js"]];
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
