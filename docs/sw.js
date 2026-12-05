const V = 'duna-202612050028';
const CORE = ['./', 'index.html', 'app.js?v=202612050028', 'styles.css?v=202612050028', 'discover.css?v=202612050028', 'manifest.webmanifest', 'icons/logo.svg', 'icons/icon-192.png', 'fonts/jakarta-latin.woff2', ...["c/unidades-77PEP7LZ.js","c/registry-WYEFVFAP.js","c/g2048-TUXQZG6L.js","c/snake-CTKYTJ7B.js","c/memoria-CJUZZ2G5.js","c/triqui-CDGMBLHI.js","c/games-NEIY6VGN.js","c/chunk-WGZEOGWT.js","c/moments-L5YJ45YK.js","c/festivos-AAN4ZZIW.js","c/saber-YAXSHDEN.js","c/sismos-GRMYTBJJ.js","c/pay-3RN4LC7I.js","c/traductor-LRY32VGN.js","c/dividir-T75PWRWK.js","c/compras-KUKQNGQ6.js","c/reloj-L2GP75P2.js","c/tv-FLZCZHP4.js","c/cine-ADW6XK7B.js","c/clima-lite-7IF6RFKZ.js","c/clima-OYFW6FBJ.js","c/divisas-HGRTJLAD.js","c/calc-VJWHYU6X.js","c/jsQR-HUGNTVNR.js","c/qr-W4CFPGK5.js","c/settings-N44CLDOW.js","c/info-LII3Y3FS.js","c/chat-ZJFXKD6Z.js","c/ia-KQ7U5ATI.js","c/reader-NDXKSPVZ.js","c/stories-SEM2MJNC.js","c/chunk-IBHD6NCJ.js","c/videos-7MUBBPNF.js","c/radio-UW2IOJT5.js","c/notifdiag-LZ32KS7C.js","c/news-EYFOAGDM.js","c/routine-IDPIN6S6.js","c/iaset-UPORGWYD.js","c/fxset-63VWWKUQ.js","c/ytset-2CCT7MK7.js","c/ota-OJRGYP4O.js","c/gallery-7D4YFC4L.js","c/kit-MSM7CKRY.js","c/notas-FIHSI3D3.js","c/chunk-VCW2X4LC.js","c/personal-XYBD2MNK.js","c/stickerpanel-NO2N76PY.js","c/composer-BXFKSO3R.js","c/docviewer-BKHHKGWG.js","c/voz-EG4BCZJB.js","c/engine-MFWTKX5V.js","c/packs-G5QE4CU2.js","c/chunk-HBLJW3PV.js","c/mediaviewer-VZEBYIRR.js","c/communities-4KWHRUQH.js","c/newchat-CHRTNWSW.js","c/extras-WDOJQMW5.js","c/chunk-OEUZXXWX.js","c/chunk-7QAKCZ4F.js","c/chunk-TCKJYH7J.js","c/predict-CD4A3W23.js","c/picker-DKYM5K5O.js","c/web-BNW4VSOL.js","c/web-Z247UMBC.js","c/calls-PBQBHQQP.js","c/native-K75XKYOI.js","c/chunk-WKYH43GY.js","c/chunk-7DQ4MLZW.js","c/download-JEMVVHZT.js","c/share-OOZ3OPKS.js","c/chunk-KMLM7NTR.js","c/media-VCXEP4PR.js","c/chunk-7ELW3WYS.js","c/sound-ZWIN5BX2.js","c/chunk-QIFOAEDG.js","c/chunk-DYXWWSMQ.js","c/chunk-VU646SBY.js","c/chunk-ETT3RBDW.js","c/chunk-K3M5G3GW.js","c/chunk-TZVG33Z2.js","c/chunk-XFSGV5IH.js","c/ui-5X2OEE5K.js","c/crypto-FKDGGCKF.js","c/autofix-S7LUJPLP.js","c/chunk-JU2P7GBI.js","c/state-O3JMMU3O.js","c/account-Z3VFME2N.js","c/chunk-FXGNMBMN.js","c/chunk-E63QHFFS.js","c/chunk-SQDDXG7I.js","c/chunk-DTD5NZ5M.js","c/chunk-EZ3R2NCP.js","c/chunk-77V2J4KH.js","c/web-HYZBBPV4.js","c/web-7RFZU7GZ.js","c/chunk-OBDVASP3.js","c/chunk-HOZMONJC.js"]];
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
