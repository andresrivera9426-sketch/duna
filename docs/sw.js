const V = 'duna-202612072056';
const CORE = ['./', 'index.html', 'app.js?v=202612072056', 'styles.css?v=202612072056', 'discover.css?v=202612072056', 'manifest.webmanifest', 'icons/logo.svg', 'icons/icon-192.png', 'fonts/jakarta-latin.woff2', ...["c/snake-EGWJ7J2J.js","c/memoria-H5OBTTGN.js","c/triqui-FME5W4LV.js","c/games-XNBPQOUC.js","c/moments-IRX6BC4Z.js","c/pay-6FRNDXK3.js","c/traductor-3C6RNONT.js","c/dividir-T75PWRWK.js","c/compras-L6P33B4C.js","c/reloj-L2GP75P2.js","c/unidades-77PEP7LZ.js","c/registry-55YNSHNL.js","c/g2048-OVJIMVXT.js","c/chunk-2MFV6CCY.js","c/clima-ZTOQPKOS.js","c/divisas-HGRTJLAD.js","c/calc-J57VIQYO.js","c/jsQR-MGP4W3UG.js","c/qr-3J3BLGVS.js","c/festivos-AAN4ZZIW.js","c/saber-WPJY7ESW.js","c/sismos-CSVTQ5MP.js","c/ia-2HFRS2XX.js","c/reader-75WCGSJW.js","c/stories-63ZACX64.js","c/chunk-QDN74JXT.js","c/videos-EXEG6ZTB.js","c/radio-367O2FDN.js","c/tv-S6NVHHUV.js","c/cine-YOACPR32.js","c/clima-lite-IDN2NLNT.js","c/iaset-BCXT5YWF.js","c/fxset-WTQKL4IY.js","c/ytset-6HFVUYVI.js","c/ota-UHLBUXZ6.js","c/gallery-N5IWSNDV.js","c/settings-W62SD5ZO.js","c/info-SSXTW35C.js","c/chat-VVJ7XRUK.js","c/docviewer-4QSPDFMU.js","c/voz-control-A52OLS3C.js","c/notifdiag-QZVOHRKS.js","c/news-S3QX6SU5.js","c/routine-N3RNNG5Q.js","c/holograma-4ARG2NQD.js","c/conversacion-3BVH63TT.js","c/extras-24WNKTQY.js","c/predict-XGSJGGPC.js","c/picker-SRMLWKFF.js","c/kit-XNCE2QDM.js","c/notas-VJEB7RWG.js","c/chunk-2DGT6YOF.js","c/personal-S2KVAWGC.js","c/stickerpanel-4WBCFUD5.js","c/composer-5UK6HO6G.js","c/engine-JR77XR2M.js","c/packs-EGOILOM4.js","c/packs18-HMAGQ7XA.js","c/chunk-H7RRGW37.js","c/age18-RF6YNW5O.js","c/audiofocus-HG3XUO5C.js","c/chunk-UGBYTJYA.js","c/mediaviewer-VZEBYIRR.js","c/communities-MMWGJMCS.js","c/newchat-PKXIPVZC.js","c/chunk-LIPAKYVU.js","c/chunk-WV5CLVDO.js","c/chunk-TCKJYH7J.js","c/web-OLIRERCE.js","c/web-6AMRUYTZ.js","c/calls-EQNF3QNI.js","c/native-UXEEOUH3.js","c/chunk-3LLY66MV.js","c/chunk-7Z34NCMY.js","c/download-CYM2P3KG.js","c/share-UHPVEMNG.js","c/chunk-3W7YQ7FX.js","c/media-GMVMKOMN.js","c/chunk-CFTIEN5B.js","c/sound-LS3TIKSI.js","c/chunk-QCXDVAKR.js","c/chunk-2IQDDLEQ.js","c/chunk-IW2RYAPB.js","c/chunk-6FVNXEDF.js","c/chunk-TMSUY4PA.js","c/chunk-2WUGYLDY.js","c/chunk-L2O6IO24.js","c/ui-5X2OEE5K.js","c/crypto-FKDGGCKF.js","c/autofix-4R46UFXE.js","c/chunk-FGW3M7EO.js","c/state-KHFT7MUN.js","c/account-OEATNHEW.js","c/chunk-DFPUO4K5.js","c/chunk-VHTQ7QNA.js","c/chunk-SQDDXG7I.js","c/chunk-OV7Z3LX6.js","c/chunk-CGOGBMS6.js","c/chunk-77V2J4KH.js","c/web-LDELJB4N.js","c/web-VRCPS6LK.js","c/chunk-BTZZ4TZ7.js","c/chunk-HOZMONJC.js"]];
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
