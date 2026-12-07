const V = 'duna-202612072335';
const CORE = ['./', 'index.html', 'app.js?v=202612072335', 'styles.css?v=202612072335', 'discover.css?v=202612072335', 'manifest.webmanifest', 'icons/logo.svg', 'icons/icon-192.png', 'fonts/jakarta-latin.woff2', ...["c/unidades-77PEP7LZ.js","c/registry-IWYF2WM5.js","c/g2048-7HWRHRYT.js","c/snake-6HXBDKLF.js","c/memoria-UW64BCXU.js","c/triqui-3QTFF7EE.js","c/games-R2FY3EMJ.js","c/chunk-6CWQB4DC.js","c/moments-TTOQLNZO.js","c/festivos-AAN4ZZIW.js","c/saber-YJZHZFRM.js","c/sismos-YLFM3IDC.js","c/pay-M4VMPRQM.js","c/traductor-QN6OBSZ5.js","c/dividir-T75PWRWK.js","c/compras-LPW27YFY.js","c/reloj-L2GP75P2.js","c/tv-AOCFV4IW.js","c/cine-UY3KSVFZ.js","c/clima-lite-KSFTUR6R.js","c/clima-34L6ENLJ.js","c/divisas-HGRTJLAD.js","c/calc-Q6AMKMAH.js","c/jsQR-MGP4W3UG.js","c/qr-MYNSBZHH.js","c/settings-WVOULWGX.js","c/info-O4LARVYM.js","c/chat-2VUB54WE.js","c/ia-5BFAMKKM.js","c/reader-L2JPTBS7.js","c/stories-G76BOKQJ.js","c/chunk-GVY4WOGF.js","c/videos-AJIME46R.js","c/radio-EU5F2YB4.js","c/conversacion-6CUS3PEK.js","c/iaset-QNA6E7RQ.js","c/voz-LDF4OJJ2.js","c/mati-QNEWLBCF.js","c/fxset-MW6YMXLZ.js","c/ytset-NVWIR4ZU.js","c/ota-55G2SR3K.js","c/gallery-T7OUJMN5.js","c/composer-BNPJVRJT.js","c/docviewer-MRO23HS5.js","c/voz-control-TU7GY5CR.js","c/chunk-PNNLVRLM.js","c/notifdiag-VVHXWS62.js","c/news-LHFHFL5B.js","c/routine-725WVBZN.js","c/holograma-IFKRQPOI.js","c/newchat-AU257F2K.js","c/extras-NELI436R.js","c/predict-IUDHKGEA.js","c/picker-4PA4KHDL.js","c/kit-2UKJK5UH.js","c/notas-BCJ5L7RU.js","c/chunk-IIDOGJGE.js","c/personal-FYBDO23I.js","c/stickerpanel-YORMP3PR.js","c/sound-323NYVNS.js","c/engine-B2VSFKUT.js","c/packs-EGOILOM4.js","c/packs18-HMAGQ7XA.js","c/chunk-H7RRGW37.js","c/age18-WPP72GET.js","c/audiofocus-HG3XUO5C.js","c/chunk-UGBYTJYA.js","c/mediaviewer-VZEBYIRR.js","c/communities-RBYRW4JE.js","c/chunk-PZNKAU6F.js","c/chunk-4XONNPT7.js","c/chunk-TCKJYH7J.js","c/chunk-P4ONTAOU.js","c/web-VRCPS6LK.js","c/web-OLIRERCE.js","c/web-6AMRUYTZ.js","c/calls-HCWX7P5I.js","c/native-GG3ZEGZL.js","c/chunk-3LLY66MV.js","c/chunk-7Z34NCMY.js","c/download-GAJOW2B5.js","c/share-4PZDRWHU.js","c/chunk-2PI3KQTS.js","c/media-L7UJYSJM.js","c/chunk-CYFJ2FWI.js","c/chunk-ESKB4KBQ.js","c/chunk-NNZGCINR.js","c/chunk-NYLMUBY5.js","c/chunk-ZZYFWFIM.js","c/chunk-J3X3XR2N.js","c/chunk-YKVVO6UV.js","c/chunk-5JZNI3PQ.js","c/sb-LR6INF5S.js","c/ui-5X2OEE5K.js","c/crypto-FKDGGCKF.js","c/autofix-SO2HJQFR.js","c/chunk-P7LSAKXW.js","c/state-DRHYO4RW.js","c/account-QASHTUNG.js","c/chunk-2LNMZRDG.js","c/chunk-VHTQ7QNA.js","c/chunk-SQDDXG7I.js","c/chunk-HZIPXOI3.js","c/chunk-IRLNZMWB.js","c/chunk-77V2J4KH.js","c/web-LDELJB4N.js","c/chunk-BTZZ4TZ7.js","c/chunk-HOZMONJC.js"]];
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
