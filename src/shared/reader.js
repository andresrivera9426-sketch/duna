// Visor integrado: todo enlace se abre DENTRO de DUNA (nunca se saca al usuario al navegador).
// - Páginas y noticias → lector limpio (texto traído por la función `ia` en modo "read", sin gastar cupo de IA)
// - Videos (YouTube/Vimeo) → reproductor embebido · Audio/radio (mp3, aac, ogg, streams) → reproductor
// - Imágenes → visor de imagen · Mapas → mapa embebido de OpenStreetMap
// Base para los futuros módulos de noticias, videos, radio y mini-apps: usan openContent({ kind, ... }).
import { sb } from '../services/sb.js';
import { S } from '../services/state.js';
import { h, icon, btn, toast, copyText, esc } from './ui.js';
import { ytEmbed, ytMode, ytPoster, ytTrack, ytContinueBtn, adsLabel, ADS as ADS_BASE } from './ytpremium.js';

const VIEWERS = {}; // registro extensible: registerViewer('kind', fn(layer, item))
export function registerViewer(kind, fn) { VIEWERS[kind] = fn; }

export function kindOf(url) {
  let u; try { u = new URL(url); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^m\./, '');
  if (socialOf(url)) return 'social';
  if (/^(youtube\.com|youtu\.be|youtube-nocookie\.com)$/.test(host)) return 'video';
  if (host === 'vimeo.com') return 'video';
  if (/\.(mp3|aac|m4a|ogg|opus|wav|flac)(\?|$)/i.test(u.pathname) || /\/(stream|live|radio)(\/|$|\.)/i.test(u.pathname) && /(icecast|shoutcast|radio|stream)/i.test(host + u.pathname)) return 'audio';
  if (/\.(mp4|webm|mov)(\?|$)/i.test(u.pathname)) return 'file-video';
  if (/\.(png|jpe?g|gif|webp|avif)(\?|$)/i.test(u.pathname)) return 'image';
  if (/openstreetmap\.org$/.test(host) || (host.startsWith('google.') || host === 'maps.google.com') && (u.pathname.startsWith('/maps') || u.searchParams.get('q'))) return 'map';
  return 'page';
}
// ---------- Redes sociales: solo reproductores oficiales (embeds) de cada plataforma ----------
export const NETS = { youtube: 'YouTube', tiktok: 'TikTok', kick: 'Kick', facebook: 'Facebook', instagram: 'Instagram', x: 'X' };
export function socialOf(url) {
  let u; try { u = new URL(url); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m|mobile)\./, ''); const p = u.pathname.split('/').filter(Boolean);
  if (/^(youtube\.com|youtu\.be|youtube-nocookie\.com|music\.youtube\.com)$/.test(host)) {
    let id = null; try { id = ytId(url); } catch {} if (!id || !/^[\w-]{6,20}$/.test(id)) return null;
    return { net: 'youtube', id, vert: p[0] === 'shorts', embed: ytEmbed(id) };
  }
  if (/(^|\.)tiktok\.com$/.test(host)) {
    const i = p.indexOf('video'), id = i >= 0 ? p[i + 1] : null;
    if (id && /^\d{6,25}$/.test(id)) return { net: 'tiktok', id, vert: true, embed: `https://www.tiktok.com/player/v1/${id}?description=1&music_info=1&rel=0` };
    return /^(vm|vt)\./.test(host) || p[0] === 't' ? { net: 'tiktok', vert: true, embed: null } : null; // enlace corto: el servidor lo resuelve
  }
  if (host === 'kick.com') {
    if (p.length === 1 && /^[\w-]{2,30}$/.test(p[0]) && !['categories', 'browse', 'search', 'following', 'signup', 'login'].includes(p[0])) return { net: 'kick', id: p[0], embed: `https://player.kick.com/${p[0]}?autoplay=true` };
    if (p.length >= 2 && /^(clips|videos)$/.test(p[1]) || p[0] === 'video') return { net: 'kick', embed: null, note: 'Kick solo ofrece reproductor oficial para canales en vivo; sus clips y videos guardados no se pueden reproducir fuera de Kick.' };
    return null;
  }
  if (host === 'instagram.com') {
    if (['p', 'reel', 'reels', 'tv'].includes(p[0]) && /^[\w-]{5,40}$/.test(p[1] || '')) return { net: 'instagram', id: p[1], vert: p[0] !== 'p', tall: p[0] === 'p', embed: `https://www.instagram.com/${p[0] === 'p' ? 'p' : 'reel'}/${p[1]}/embed/captioned/` };
    return null;
  }
  if (/(^|\.)facebook\.com$/.test(host) || host === 'fb.watch') {
    if (host === 'fb.watch' || p[0] === 'share') return { net: 'facebook', embed: null }; // enlace corto: el servidor lo resuelve
    const video = /\/(videos|watch|reel|reels)(\/|$)/.test(u.pathname) || u.searchParams.has('v') && p[0] === 'watch';
    const post = /\/(posts|photos|permalink\.php|story\.php)/.test(u.pathname) || p[0] === 'photo.php';
    if (!video && !post) return null;
    return { net: 'facebook', vert: /reel/.test(u.pathname), tall: !video, embed: `https://www.facebook.com/plugins/${video ? 'video' : 'post'}.php?href=${encodeURIComponent(u.toString())}&show_text=true&width=500` };
  }
  if (/^(x\.com|twitter\.com)$/.test(host)) {
    const i = p.indexOf('status'), id = i > 0 ? p[i + 1] : null; if (!id || !/^\d{1,25}$/.test(id)) return null;
    return { net: 'x', id, tall: true, embed: `https://platform.twitter.com/embed/Tweet.html?id=${id}&dnt=true&lang=es&theme=${document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'}` };
  }
  return null;
}
const socialCache = new Map();
export function socialMeta(url) {
  if (!socialCache.has(url)) socialCache.set(url, sb.functions.invoke('vista-enlace', { body: { url, mode: 'social' } }).then(({ data, error }) => { if (error || !data || data.error) throw new Error('sin datos'); return data; }).catch(e => { socialCache.delete(url); throw e; }));
  return socialCache.get(url);
}
const STOP = new Set('de la el los las un una y o que en por para con sin del al se su sus lo es son mi tu te me le les ya no si más muy pero como este esta estos estas ese esa the and for with you your this that from are was have has not but all our out just video videos reel post live stream watch tiktok instagram facebook youtube kick twitter'.split(' '));
export function topicsOf(text) {
  const tags = [...new Set((String(text).match(/#[\p{L}\p{N}_]{2,30}/gu) || []).map(t => t.slice(1).toLowerCase()))];
  return tags.filter(t => !STOP.has(t)).slice(0, 6); // solo los temas que puso el autor; el resto lo resume IA DUNA a pedido
}
function ytId(u) { const x = new URL(u); if (x.hostname.endsWith('youtu.be')) return x.pathname.slice(1); if (x.pathname.startsWith('/shorts/') || x.pathname.startsWith('/embed/') || x.pathname.startsWith('/live/')) return x.pathname.split('/')[2]; return x.searchParams.get('v'); }
function latLon(u) {
  const x = new URL(u); let la = x.searchParams.get('mlat'), lo = x.searchParams.get('mlon');
  if (!la) { const q = (x.searchParams.get('q') || '').split(','); if (q.length === 2 && !isNaN(+q[0])) [la, lo] = q; }
  if (!la) { const m = x.hash.match(/map=\d+\/(-?[\d.]+)\/(-?[\d.]+)/); if (m) [, la, lo] = m; }
  return la ? [+la, +lo] : null;
}

/** Abre cualquier URL dentro de la app */
export function openLink(url, extra = {}) {
  if (!/^https?:\/\//i.test(url || '')) return;
  try { const u = new URL(url); if (u.origin === location.origin && u.pathname === location.pathname && u.hash) { location.hash = u.hash; return; } } catch {}
  // Enlaces de descarga (APK, Drive, zip…): se revisan y se descargan; si resulta ser una página, se abre el lector
  if (!extra.noDownload && /\.(apk|xapk|apks|zip|rar|7z|tar|gz|exe|msi|dmg|iso|bin)(\?|#|$)|(drive|docs)\.google\.com\/(file\/d\/|uc\b|open\b)|drive\.usercontent\.google\.com|[?&](dl|download)=1\b|\/download\b/i.test(url)) return import('./download.js').then(async d => {
    if (d.maybeDownload(url)) { const t = toast('Revisando el enlace…', 2500); const done = await d.handleDownload(url); t?.remove?.(); if (done) return null; }
    return openContent({ kind: kindOf(url) || 'page', url, ...extra });
  });
  return openContent({ kind: kindOf(url) || 'page', url, ...extra });
}

let stack = [];
export function openContent(item) {
  const layer = h('div', { class: 'reader', role: 'dialog', 'aria-modal': 'true', 'aria-label': item.title || 'Visor' });
  const close = () => { layer.classList.add('out'); setTimeout(() => layer.remove(), 220); stack = stack.filter(x => x !== layer); document.removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape' && stack[stack.length - 1] === layer) { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', key);
  const title = h('b', { class: 'rd-title' }, item.title || hostOf(item.url) || '');
  const site = h('small', { class: 'rd-site' }, item.sub || hostOf(item.url) || '');
  const share = () => import('./share.js').then(m => m.shareToChat((item.title ? item.title + '\n' : '') + item.url));
  const acts = h('div', { class: 'acts' }, (item.actions || []).map(a => btn(a.icon, a.label, () => a.fn(ctx))),
    item.url ? btn('share', 'Compartir en un chat', share) : null, item.url ? btn('copy', 'Copiar enlace', () => copyText(item.url)) : null);
  const body = h('div', { class: 'rd-body' });
  layer.append(h('header', { class: 'rd-head' }, btn('back', 'Volver', close), h('div', { class: 'rd-id' }, title, site), acts), body);
  document.body.append(layer); stack.push(layer);
  var ctx = { layer, body, acts, close, setTitle: t => { title.textContent = t; } };
  (VIEWERS[item.kind] || VIEWERS.page)(ctx, item);
  return ctx;
}
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

// ---------- Lector de páginas ----------
registerViewer('page', async (ctx, item) => {
  ctx.body.append(h('div', { class: 'spinner' }), h('p', { class: 'muted center' }, 'Abriendo dentro de DUNA…'));
  try {
    const { data, error } = await sb.functions.invoke('ia', { body: { mode: 'read', url: item.url } });
    if (error) { let m = 'No se pudo abrir esa página ahora'; try { m = (await error.context.json()).error || m; } catch {} throw new Error(m); }
    ctx.setTitle(data.title || hostOf(item.url));
    ctx.body.innerHTML = '';
    const art = h('article', { class: 'rd-art', html: md(data.text || '') });
    const sumBox = h('div', { class: 'rd-sum' });
    const sumB = h('button', { class: 'btn primary sm', onclick: async () => {
      sumB.disabled = true; sumBox.innerHTML = ''; sumBox.append(h('div', { class: 'spinner sm' }));
      try { const ia = await import('../features/ia/ia.js'); if (!(await ia.iaConsent())) { sumBox.innerHTML = ''; sumB.disabled = false; return; }
        const r = await ia.askIA('article', { text: (data.text || '').slice(0, 20000), title: data.title });
        sumBox.innerHTML = ''; sumBox.append(h('b', null, '✨ Resumen de IA DUNA'), h('div', { class: 'txt', html: md(r.text) }));
      } catch (e) { sumBox.innerHTML = ''; sumBox.append(h('p', { class: 'muted' }, e.message)); }
      sumB.disabled = false; } }, icon('sparkle', 16), ' Resumir con IA DUNA');
    ctx.body.append(h('div', { class: 'rd-wrap' }, h('h1', null, data.title || ''), h('p', { class: 'rd-meta' }, data.site || hostOf(item.url)), h('div', { class: 'rd-tools' }, sumB), sumBox, art));
  } catch (e) { ctx.body.innerHTML = ''; ctx.body.append(h('div', { class: 'rd-wrap' }, h('p', { class: 'muted' }, e.message), h('button', { class: 'btn ghost sm', onclick: () => { ctx.close(); openContent(item); } }, 'Reintentar'))); }
});
// ---------- Video embebido ----------
registerViewer('video', (ctx, item) => {
  const u = new URL(item.url); let src = null;
  if (/vimeo\.com$/.test(u.hostname)) { const id = u.pathname.split('/').filter(x => /^\d+$/.test(x)).pop(); if (id) src = 'https://player.vimeo.com/video/' + id + '?autoplay=1&playsinline=1&dnt=1'; }
  else if (socialOf(item.url)) return VIEWERS.social(ctx, item); // YouTube: con la etiqueta de anuncios de la plataforma
  if (!src) return VIEWERS.page(ctx, { ...item, kind: 'page' });
  dispatchEvent(new Event('duna:media'));
  ctx.layer.classList.add('rd-media');
  ctx.body.append(h('div', { class: 'rd-player' }, h('iframe', { src, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin', title: item.title || 'Video' })));
});
// ---------- Publicaciones de redes (YouTube, TikTok, Kick, Facebook, Instagram, X) ----------
// Reproductor oficial de cada red en un iframe aislado (sandbox, sin salir de DUNA). DUNA no muestra anuncios propios
// ni bloquea los de la plataforma: por eso la etiqueta «Puede incluir anuncios de la plataforma».
registerViewer('social', (ctx, item) => {
  const s = socialOf(item.url); if (!s) return VIEWERS.page(ctx, { ...item, kind: 'page' });
  dispatchEvent(new Event('duna:media'));
  ctx.layer.classList.add('rd-media', 'rd-social'); ctx.setTitle(item.title || NETS[s.net]);
  const player = h('div', { class: 'rd-player soc-player' });
  let tracker = null; const adsSpan = h('span', null, '');
  const setAds = base => { adsSpan.textContent = (s.net === 'youtube' ? (base ? ADS_BASE : adsLabel()) : ADS_BASE) + ' · ' + NETS[s.net]; };
  const mount = x => {
    player.className = 'rd-player soc-player ' + (x.vert ? 'vert' : x.tall ? 'tall' : '') + ' net-' + x.net; player.innerHTML = '';
    if (x.embed) { const fr = h('iframe', { src: x.embed, title: NETS[x.net], allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin', sandbox: 'allow-scripts allow-same-origin allow-popups allow-presentation allow-popups-to-escape-sandbox allow-storage-access-by-user-activation' }); player.append(fr); if (x.net === 'youtube') tracker = ytTrack(fr); }
    else player.append(h('div', { class: 'soc-none' }, h('p', null, x.note || 'Buscando el reproductor oficial…')));
  };
  const premiumApp = s.net === 'youtube' && ytMode() === 'app';
  if (premiumApp) { player.className = 'rd-player soc-player ' + (s.vert ? 'vert' : '') + ' net-youtube'; player.append(ytPoster({ id: s.id, vert: s.vert, onHere: () => { setAds(true); mount(s); const b = ytContinueBtn(s.id, { get t() { return tracker?.t || 0; } }, s.vert); if (b) contBox.append(b); } })); setAds(false); }
  else { mount(s); setAds(false); }
  const contBox = h('div', { class: 'yt-cont' }); if (s.net === 'youtube' && !premiumApp) { const b = ytContinueBtn(s.id, { get t() { return tracker?.t || 0; } }, s.vert); if (b) contBox.append(b); }
  const info = h('div', { class: 'soc-info' }, h('div', { class: 'spinner sm' }));
  const sumBox = h('div', { class: 'rd-sum' });
  ctx.body.append(player, h('div', { class: 'soc-meta' }, h('p', { class: 'soc-ads' }, icon('info', 14), adsSpan), contBox, info, sumBox));
  socialMeta(item.url).then(d => {
    if (!s.embed) { const s2 = d.url && socialOf(d.url); if (s2?.embed) mount(s2); else if (s.net === 'tiktok' && /^\d+$/.test(d.embedId || '')) mount({ ...s, embed: `https://www.tiktok.com/player/v1/${d.embedId}?description=1&music_info=1&rel=0` }); else if (!s.note) mount({ ...s, note: 'Esta publicación no tiene reproductor oficial disponible.' }); }
    const text = [d.title, d.description].filter(Boolean).join('\n').replace(/&mdash;/g, '—').replace(/&amp;/g, '&'); const topics = topicsOf(text);
    info.innerHTML = '';
    if (d.title && !/^(instagram|facebook|tiktok)$/i.test(d.title.trim())) info.append(h('b', { class: 'soc-title' }, d.title));
    if (d.author) info.append(h('small', { class: 'muted' }, d.author));
    if (topics.length) info.append(h('div', { class: 'soc-topics' }, topics.map(t => h('span', { class: 'chip sm' }, '#' + t))));
    if (text.length > 3) {
      const b = h('button', { class: 'btn primary sm', onclick: async () => {
        b.disabled = true; sumBox.innerHTML = ''; sumBox.append(h('div', { class: 'spinner sm' }));
        try { const ia = await import('../features/ia/ia.js'); if (!(await ia.iaConsent())) { sumBox.innerHTML = ''; b.disabled = false; return; }
          const r = await ia.askIA('article', { title: d.title, text: `Esta es toda la información pública de una publicación de ${NETS[s.net]} (no hay más texto). Con solo esto, di en 1-2 frases de qué trata y luego sus temas con •, sin inventar.\nAutor: ${d.author || 'desconocido'}\nTítulo y descripción: ${text}${topics.length ? '\nEtiquetas: ' + topics.join(', ') : ''}` });
          sumBox.innerHTML = ''; sumBox.append(h('b', null, '✨ Resumen de IA DUNA'), h('div', { class: 'txt', html: md(r.text) }));
        } catch (e) { sumBox.innerHTML = ''; sumBox.append(h('p', { class: 'muted' }, e.message)); }
        b.disabled = false; } }, icon('sparkle', 16), ' Resumen y temas con IA DUNA');
      info.append(h('div', { class: 'rd-tools' }, b));
    }
  }).catch(() => { info.innerHTML = ''; if (!s.embed && !s.note) mount({ ...s, note: 'No se pudo abrir esta publicación ahora.' }); });
});
registerViewer('file-video', (ctx, item) => { dispatchEvent(new Event('duna:media')); ctx.layer.classList.add('rd-media'); ctx.body.append(h('div', { class: 'rd-player' }, h('video', { src: item.url, controls: true, autoplay: true, playsinline: true }))); });
// ---------- Audio / radio ----------
registerViewer('audio', (ctx, item) => {
  ctx.body.append(h('div', { class: 'rd-wrap rd-audio' }, h('div', { class: 'rd-disc' }, icon('headphones', 48)), h('h2', null, item.title || hostOf(item.url)),
    h('audio', { src: item.url, controls: true, autoplay: true, preload: 'none' })));
});
// ---------- Mini apps y juegos: la app pinta su propia interfaz dentro de la capa ----------
registerViewer('app', (ctx, item) => { ctx.layer.classList.add('rd-app'); item.mount(ctx); });
// ---------- Imagen ----------
registerViewer('image', (ctx, item) => { ctx.layer.classList.add('rd-media'); ctx.body.append(h('div', { class: 'rd-img' }, h('img', { src: item.url, alt: item.title || '' }))); });
// ---------- Mapa ----------
registerViewer('map', (ctx, item) => {
  const ll = item.lat != null ? [item.lat, item.lon] : latLon(item.url);
  if (!ll) return VIEWERS.page(ctx, { ...item, kind: 'page' });
  const [la, lo] = ll, d = 0.006;
  ctx.setTitle(item.title || 'Ubicación'); ctx.layer.classList.add('rd-media');
  ctx.body.append(h('div', { class: 'rd-player rd-map' }, h('iframe', { title: 'Mapa', src: `https://www.openstreetmap.org/export/embed.html?bbox=${lo - d},${la - d},${lo + d},${la + d}&layer=mapnik&marker=${la},${lo}` })),
    h('p', { class: 'fine center' }, `${la.toFixed(5)}, ${lo.toFixed(5)} · © OpenStreetMap`));
});

// Markdown mínimo y seguro (escapa todo y luego da formato); los enlaces siguen abriéndose dentro de la app
export function md(t) {
  const lines = esc(String(t || '')).replace(/!\[[^\]]*\]\([^)]*\)/g, '').split('\n'); let out = '', list = false;
  const inl = s => s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>');
  for (let l of lines) {
    l = l.trimEnd(); const li = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/);
    if (li && !li[1].trim()) continue;
    if (li) { if (!list) { out += '<ul>'; list = true; } out += '<li>' + inl(li[1]) + '</li>'; continue; }
    if (list) { out += '</ul>'; list = false; }
    const hd = l.match(/^(#{1,4})\s+(.*)/);
    if (hd) out += `<h${Math.min(4, hd[1].length + 1)}>${inl(hd[2])}</h${Math.min(4, hd[1].length + 1)}>`;
    else if (/^(-{3,}|={3,})$/.test(l)) out += '<hr>';
    else if (l.trim()) out += '<p>' + inl(l) + '</p>';
  }
  return out + (list ? '</ul>' : '');
}

// Intercepta TODOS los enlaces externos de la app (mensajes, fuentes de IA, vistas previas, mapas…)
export function interceptLinks() {
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey) return;
    const a = e.target.closest?.('a[href]'); if (!a || a.hasAttribute('download') || a.dataset.external != null) return;
    const href = a.getAttribute('href'); if (!/^https?:\/\//i.test(href)) return;
    e.preventDefault(); openLink(href, { title: a.dataset.title || undefined });
  }, true);
  // window.open(...) también se queda dentro de la app
  const wo = window.open; window.open = (u, t, f) => (/^https?:|^data:image|^blob:/i.test(String(u || '')) && !f) ? (/^(data|blob):/.test(u) ? openContent({ kind: 'image', url: u }) : openLink(String(u)), null) : wo.call(window, u, t, f);
}
(window.__duna ||= {}).openContent = openContent; // gancho para pruebas
