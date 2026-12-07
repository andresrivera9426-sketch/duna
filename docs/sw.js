const V = 'duna-202612072106';
const CORE = ['./', 'index.html', 'app.js?v=202612072106', 'styles.css?v=202612072106', 'discover.css?v=202612072106', 'manifest.webmanifest', 'icons/logo.svg', 'icons/icon-192.png', 'fonts/jakarta-latin.woff2', ...["c/unidades-77PEP7LZ.js","c/registry-V2ROW3XS.js","c/g2048-V2B3BQIC.js","c/snake-52ULXWAP.js","c/memoria-6M2R5IPJ.js","c/triqui-CPLLVZBY.js","c/games-VIQQT6FK.js","c/chunk-UYZ6L6O5.js","c/moments-ZV4OU5TB.js","c/festivos-AAN4ZZIW.js","c/saber-PHT3KF3N.js","c/sismos-EMK56RNP.js","c/pay-ZRRWIVDR.js","c/traductor-I6553I5W.js","c/dividir-T75PWRWK.js","c/compras-2AX2JP2Y.js","c/reloj-L2GP75P2.js","c/tv-NL3WGKQV.js","c/cine-453BEP4T.js","c/clima-lite-BGKNGHJW.js","c/clima-UUH5OP74.js","c/divisas-HGRTJLAD.js","c/calc-22O6WDBZ.js","c/jsQR-MGP4W3UG.js","c/qr-N262RFOK.js","c/chat-JE7TGODC.js","c/ia-NQ24HIXF.js","c/reader-7CFBB5GA.js","c/voz-52FVX7N7.js","c/mati-GDNZVUJP.js","c/stories-IAE7IJYK.js","c/chunk-NSKSN3XJ.js","c/videos-NORCU6AY.js","c/radio-5U2XI35P.js","c/conversacion-6CUS3PEK.js","c/iaset-UL73SUTO.js","c/fxset-MW6YMXLZ.js","c/ytset-NVWIR4ZU.js","c/ota-O4OTR73T.js","c/gallery-T7OUJMN5.js","c/settings-MJZPMYZE.js","c/info-56CVGMNM.js","c/composer-PD5ZTRYU.js","c/docviewer-2BE2VSNZ.js","c/voz-control-FDRUX54Y.js","c/chunk-BUYWHFUU.js","c/notifdiag-66WLB5VK.js","c/news-RZWPRFEN.js","c/routine-2FJ5CIQA.js","c/holograma-DA43YXOQ.js","c/newchat-IXI2VWGZ.js","c/extras-PPRJ6G4O.js","c/predict-IUDHKGEA.js","c/picker-4PA4KHDL.js","c/kit-REUNEPUS.js","c/notas-IACH5LUZ.js","c/chunk-DME7YXE2.js","c/personal-NSS27IHU.js","c/stickerpanel-YORMP3PR.js","c/sound-323NYVNS.js","c/engine-B2VSFKUT.js","c/packs-EGOILOM4.js","c/packs18-HMAGQ7XA.js","c/chunk-H7RRGW37.js","c/age18-WPP72GET.js","c/audiofocus-HG3XUO5C.js","c/chunk-UGBYTJYA.js","c/mediaviewer-VZEBYIRR.js","c/communities-EKDVN6TJ.js","c/chunk-VLPHI2WQ.js","c/chunk-4XONNPT7.js","c/chunk-TCKJYH7J.js","c/chunk-P4ONTAOU.js","c/web-VRCPS6LK.js","c/web-OLIRERCE.js","c/web-6AMRUYTZ.js","c/calls-2J5VXSEL.js","c/native-AY5Q5V7X.js","c/chunk-3LLY66MV.js","c/chunk-7Z34NCMY.js","c/download-4BIFQ2EE.js","c/share-4PZDRWHU.js","c/chunk-2PI3KQTS.js","c/media-L7UJYSJM.js","c/chunk-CYFJ2FWI.js","c/chunk-DWFJLR6K.js","c/chunk-NNZGCINR.js","c/chunk-WAHZGFNU.js","c/chunk-N64AM5TM.js","c/chunk-J3X3XR2N.js","c/chunk-4RRVRNRZ.js","c/chunk-5JZNI3PQ.js","c/sb-LR6INF5S.js","c/ui-5X2OEE5K.js","c/crypto-FKDGGCKF.js","c/autofix-SO2HJQFR.js","c/chunk-P7LSAKXW.js","c/state-DRHYO4RW.js","c/account-QASHTUNG.js","c/chunk-2LNMZRDG.js","c/chunk-VHTQ7QNA.js","c/chunk-SQDDXG7I.js","c/chunk-HZIPXOI3.js","c/chunk-IRLNZMWB.js","c/chunk-77V2J4KH.js","c/web-LDELJB4N.js","c/chunk-BTZZ4TZ7.js","c/chunk-HOZMONJC.js"]];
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
