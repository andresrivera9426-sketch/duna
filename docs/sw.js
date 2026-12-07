const V = 'duna-202612072047';
const CORE = ['./', 'index.html', 'app.js?v=202612072047', 'styles.css?v=202612072047', 'discover.css?v=202612072047', 'manifest.webmanifest', 'icons/logo.svg', 'icons/icon-192.png', 'fonts/jakarta-latin.woff2', ...["c/snake-EAMJKYVL.js","c/memoria-PWN2XNAB.js","c/triqui-X2UZ42V4.js","c/games-A46CCTZA.js","c/moments-SZRGRFBH.js","c/pay-FJYQLKTX.js","c/traductor-GBM54EMN.js","c/dividir-T75PWRWK.js","c/compras-BLOUPC2M.js","c/reloj-L2GP75P2.js","c/unidades-77PEP7LZ.js","c/registry-Q47AIZPT.js","c/g2048-BPME25ZF.js","c/chunk-DQJQS6L3.js","c/clima-5GFQXNCV.js","c/divisas-HGRTJLAD.js","c/calc-LVZLOB4S.js","c/jsQR-HUGNTVNR.js","c/qr-HQQX4V6T.js","c/festivos-AAN4ZZIW.js","c/saber-SUZD52PC.js","c/sismos-45BA2WTW.js","c/ia-O773HI2F.js","c/reader-UV5SVNDV.js","c/stories-26YZGHUO.js","c/chunk-SZFKFCWB.js","c/videos-QKJRLRTC.js","c/radio-76NQTFYK.js","c/tv-DYO37X6U.js","c/cine-KDY4DYSX.js","c/clima-lite-YYQOCPK6.js","c/iaset-YZU62QL7.js","c/fxset-4OXXJYMC.js","c/ytset-2CCT7MK7.js","c/ota-TXUTUV5H.js","c/gallery-7D4YFC4L.js","c/settings-C6HSQHJE.js","c/info-7V5UQI3G.js","c/chat-COP5KNBB.js","c/docviewer-JPQTL6RX.js","c/voz-control-ETNRK5DI.js","c/notifdiag-QSH2C5XW.js","c/news-QP6SEIXK.js","c/routine-RR27TL5I.js","c/holograma-RVKAQUSR.js","c/conversacion-5ELBOLJJ.js","c/extras-BWC6ZWAP.js","c/predict-CD4A3W23.js","c/picker-5FRIGESE.js","c/kit-EVB2NXBP.js","c/notas-6UDZ6T65.js","c/chunk-HYGS6TBU.js","c/personal-QQX5535E.js","c/stickerpanel-6LQ2FXUC.js","c/composer-M4GFDKQ5.js","c/engine-TWGZWCB5.js","c/packs-EGOILOM4.js","c/packs18-HMAGQ7XA.js","c/chunk-H7RRGW37.js","c/age18-2AZGUH2N.js","c/audiofocus-HG3XUO5C.js","c/chunk-UGBYTJYA.js","c/mediaviewer-VZEBYIRR.js","c/communities-JR5AYPEH.js","c/newchat-2BSC62IK.js","c/chunk-EDXIW4R6.js","c/chunk-3BPUR2UF.js","c/chunk-TCKJYH7J.js","c/web-BNW4VSOL.js","c/web-Z247UMBC.js","c/calls-V6R6XXH3.js","c/native-6GMKSEFJ.js","c/chunk-WKYH43GY.js","c/chunk-7DQ4MLZW.js","c/download-LTARAUS4.js","c/share-OOZ3OPKS.js","c/chunk-KMLM7NTR.js","c/media-VCXEP4PR.js","c/chunk-7ELW3WYS.js","c/sound-AZBRPQSR.js","c/chunk-6IQU42NH.js","c/chunk-VD3TN2P3.js","c/chunk-VU646SBY.js","c/chunk-DWGMZHY5.js","c/chunk-K3M5G3GW.js","c/chunk-GBPUZUAX.js","c/chunk-XFSGV5IH.js","c/ui-5X2OEE5K.js","c/crypto-FKDGGCKF.js","c/autofix-S7LUJPLP.js","c/chunk-JU2P7GBI.js","c/state-O3JMMU3O.js","c/account-Z3VFME2N.js","c/chunk-FXGNMBMN.js","c/chunk-E63QHFFS.js","c/chunk-SQDDXG7I.js","c/chunk-DTD5NZ5M.js","c/chunk-EZ3R2NCP.js","c/chunk-77V2J4KH.js","c/web-HYZBBPV4.js","c/web-7RFZU7GZ.js","c/chunk-OBDVASP3.js","c/chunk-HOZMONJC.js"]];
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
