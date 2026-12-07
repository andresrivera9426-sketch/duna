import { sb, rpc } from '../../services/sb.js';
import { getOrig, delOrig } from '../../shared/autofix.js';
import { h, icon, richText, onlyEmoji, fmtTime, fmtDur, fmtSize, toast, esc, download, hue } from '../../shared/ui.js';
import { S, nameOf, findMsg, previewText, systemText, emit, loadProfiles, isE2E, encryptFor } from '../../services/state.js';
import { mediaUrl, mediaBlob } from '../../services/media.js';
import { stickerUrl } from '../../shared/stickers.js';
import { fxWatch } from '../fx/trigger.js';
import { packSticker } from '../fx/stkimg.js';
import { emojiAnim } from '../fx/prefs.js';
import { gifUrl } from '../../shared/gifs.js';
import { avatar, ticks } from '../../shared/people.js';
import { iaBody } from '../ia/ia-lite.js';
import { docType, fileName, HOW } from '../../shared/doctype.js';

// ===== Reproductor de audio único (no se interrumpe al redibujar) =====
export const player = { audio: new Audio(), id: null, rate: 1 };
player.audio.addEventListener('timeupdate', () => updatePlayers());
player.audio.addEventListener('ended', () => { const id = player.id; player.id = null; updatePlayers(); autoNext(id); });
player.audio.addEventListener('pause', () => updatePlayers());
player.audio.addEventListener('play', () => { updatePlayers(); import('../../shared/audiofocus.js').then(f => f.claim('nota', () => player.audio.pause())); }); // una nota de voz calla la voz de la IA (y viceversa)
function updatePlayers() {
  document.querySelectorAll('.aplayer').forEach(el => {
    const on = el.dataset.mid === player.id;
    const dur = +el.dataset.dur || player.audio.duration || 0;
    el.classList.toggle('playing', on && !player.audio.paused);
    const pr = on ? (player.audio.currentTime / (player.audio.duration || dur || 1)) : 0;
    const bars = el.querySelectorAll('.awave i'); bars.forEach((b, k) => b.style.opacity = (k + 0.5) / bars.length <= pr ? 1 : 0.35);
    const t = el.querySelector('.adur'); if (t) t.textContent = on && player.audio.currentTime > 0 ? fmtDur(player.audio.currentTime) : fmtDur(dur);
    const b = el.querySelector('.aplay'); if (b) { b.innerHTML = ''; b.append(icon(on && !player.audio.paused ? 'pause' : 'play', 20)); }
  });
}
function autoNext(prevId) {
  if (!prevId || !S.current) return;
  const arr = S.msgs.get(S.current) || []; const i = arr.findIndex(m => m.id === prevId);
  const next = arr.slice(i + 1).find(m => m.kind === 'voice'); if (next && next.sender_id === arr[i].sender_id) playMsg(next);
}
export async function playMsg(m) {
  if (player.id === m.id) { player.audio.paused ? player.audio.play() : player.audio.pause(); return; }
  try {
    const url = await mediaUrl(m); player.id = m.id; player.audio.src = url; player.audio.playbackRate = player.rate; await player.audio.play();
  } catch (e) { toast('No se pudo reproducir el audio'); }
}
function audioPlayer(m) {
  const wave = m.meta?.wave || Array(40).fill(6);
  const el = h('div', { class: 'aplayer' + (m.kind === 'voice' ? ' voice' : ''), dataset: { mid: m.id, dur: m.media?.dur || 0 } },
    m.kind === 'voice' ? avatar(m.sender_id === S.user.id ? S.me : S.profiles.get(m.sender_id), 38) : h('span', { class: 'aicon' }, icon('headphones', 20)),
    h('button', { class: 'aplay', 'aria-label': 'Reproducir', onclick: e => { e.stopPropagation(); playMsg(m); } }, icon('play', 20)),
    h('div', { class: 'awave', onclick: e => {
      e.stopPropagation(); if (player.id !== m.id) return playMsg(m);
      const r = e.currentTarget.getBoundingClientRect(); player.audio.currentTime = (e.clientX - r.left) / r.width * (player.audio.duration || 0);
    } }, wave.map(v => h('i', { style: { height: v + 'px' } }))),
    h('div', { class: 'ameta' }, h('span', { class: 'adur' }, fmtDur(m.media?.dur)),
      h('button', { class: 'arate', onclick: e => { e.stopPropagation(); player.rate = player.rate === 1 ? 1.5 : player.rate === 1.5 ? 2 : 1; player.audio.playbackRate = player.rate; document.querySelectorAll('.arate').forEach(b => b.textContent = player.rate + '×'); } }, player.rate + '×')));
  setTimeout(updatePlayers, 0);
  return el;
}

// ===== Visor de medios =====
// Visor integrado (módulo aparte que se descarga solo al abrir una foto o video)
export function chatMediaList(chatId) { return (S.msgs.get(chatId) || []).filter(x => ['image', 'video'].includes(x.kind) && x.media && !x.view_once && !x.deleted_for_all && (x.media.path || x._localUrl)); }
function toItem(m) {
  const md = m.media || {};
  return { m, kind: m.kind === 'video' ? 'video' : 'image', src: onp => mediaUrl(m, 'full', onp), pv: md.pv || m._localPv ? () => mediaUrl(m, 'pv') : null, poster: md.thumb,
    title: m.sender_id === S.user.id ? 'Tú' : nameOf(m.sender_id), sub: new Date(m.created_at).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) + ' · ' + fmtTime(m.created_at), caption: m.body || '', dur: md.dur };
}
export async function openMedia(m, opts = {}) {
  const list = chatMediaList(m.chat_id); let idx = list.findIndex(x => x.id === m.id); if (idx < 0) { list.push(m); idx = list.length - 1; }
  const v = await import('../../shared/mediaviewer.js');
  return v.openViewer(list.map(toItem), idx, { ...opts, onDownload: it => saveMedia(it.m), onForward: it => import('./chat.js').then(c => c.forwardSheet([it.m])) });
}
export async function saveMedia(m) {
  try { toast('Descargando…', 1200); const b = await mediaBlob(m); const ext = (b.type || m.media?.mime || '').split('/')[1]?.split(';')[0] || 'bin';
    const base = (m.media?.name || 'duna-' + m.id).replace(/\.[a-z0-9]{2,5}$/i, ''); download(base + '.' + ext.replace('jpeg', 'jpg'), b); } catch { toast('No se pudo descargar'); }
}
export async function viewer(m, { onclose } = {}) {
  if (!m.view_once) return openMedia(m, { onclose });
  const wrap = h('div', { class: 'viewer', role: 'dialog', 'aria-label': 'Visor' });
  const close = () => { wrap.remove(); document.removeEventListener('keydown', k); onclose && onclose(); };
  const k = e => e.key === 'Escape' && close();
  document.addEventListener('keydown', k);
  const body = h('div', { class: 'viewer-body', onclick: e => e.target === body && close() }, h('div', { class: 'spinner' }));
  wrap.append(h('div', { class: 'viewer-head' }, h('div', null, h('b', null, nameOf(m.sender_id)), h('small', null, ' · ' + fmtTime(m.created_at))),
    h('div', null, !m.view_once ? h('button', { class: 'icon-btn light', title: 'Descargar', onclick: async () => { const u = await mediaUrl(m); const a = h('a', { href: u, download: m.media?.name || ('duna-' + m.id + '.' + (m.media?.mime?.split('/')[1] || 'bin')) }); a.click(); } }, icon('download')) : null,
      h('button', { class: 'icon-btn light', title: 'Cerrar', onclick: close }, icon('x')))), body,
    m.body ? h('div', { class: 'viewer-cap', html: richText(m.body) }) : null);
  document.body.append(wrap);
  try {
    const url = await mediaUrl(m);
    body.innerHTML = '';
    body.append(m.kind === 'video' ? h('video', { src: url, controls: true, autoplay: true, playsInline: true }) : h('img', { src: url, alt: m.body || 'Foto' }));
  } catch { body.innerHTML = ''; body.append(h('p', null, m.view_once ? 'Este archivo ya no está disponible.' : 'No se pudo cargar el archivo.')); }
  return close;
}

// ===== Mapa liviano (una sola tesela de OpenStreetMap) =====
function tile(lat, lon, z = 15) {
  const n = 2 ** z, x = (lon + 180) / 360 * n, r = lat * Math.PI / 180, y = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n;
  return { url: `https://tile.openstreetmap.org/${z}/${Math.floor(x)}/${Math.floor(y)}.png`, px: (x % 1) * 100, py: (y % 1) * 100 };
}
function locationCard(m) {
  const { lat, lon, acc, live_until, name } = m.meta || {};
  if (lat == null) return h('div', { class: 'muted' }, 'Ubicación no disponible');
  const t = tile(lat, lon); const live = live_until && new Date(live_until) > new Date();
  const link = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`;
  return h('div', { class: 'loc' },
    h('a', { class: 'loc-map', href: link, target: '_blank', rel: 'noopener', style: { backgroundImage: `url(${t.url})` } }, h('span', { class: 'pin' + (live ? ' live' : ''), style: { left: t.px + '%', top: t.py + '%' } })),
    h('div', { class: 'loc-info' }, h('b', null, live ? '📡 Ubicación en tiempo real' : (name || 'Ubicación')),
      h('small', null, live ? 'Hasta las ' + fmtTime(live_until) : `${(+lat).toFixed(5)}, ${(+lon).toFixed(5)}` + (acc ? ` · ±${Math.round(acc)} m` : '')),
      h('div', { class: 'loc-links' }, h('a', { href: link, 'data-title': name || 'Ubicación' }, 'Ver mapa'),
        live && m.sender_id === S.user.id ? h('button', { class: 'linkish', onclick: e => { e.stopPropagation(); import('./composer.js').then(c => c.stopLive(m)); } }, 'Dejar de compartir') : null)),
    h('small', { class: 'osm' }, '© OpenStreetMap'));
}
function contactCard(m) {
  const c = m.meta || {};
  return h('div', { class: 'contact-card' },
    h('div', { class: 'cc-top' }, avatar({ id: c.user_id, display_name: c.name, avatar_path: c.avatar_path }, 42), h('div', null, h('b', null, c.name || 'Contacto'), h('small', null, c.username ? '@' + c.username : c.phone || ''))),
    c.user_id && c.user_id !== S.user.id ? h('div', { class: 'cc-acts' },
      h('button', { onclick: e => { e.stopPropagation(); import('./newchat.js').then(n => n.startDirect(c.user_id)); } }, 'Enviar mensaje'),
      h('button', { onclick: async e => { e.stopPropagation(); await sb.from('contacts').upsert({ owner_id: S.user.id, contact_id: c.user_id }); await loadProfiles([c.user_id], true); toast('Añadido a tus contactos'); } }, 'Añadir')) : null);
}
function pollCard(m) {
  const p = m.meta || {}; const votes = S.votes.get(m.id) || [];
  const voters = new Set(votes.map(v => v.user_id)); const mine = new Set(votes.filter(v => v.user_id === S.user.id).map(v => v.option_idx));
  const total = voters.size || 0;
  const vote = async (i) => {
    try {
      if (mine.has(i)) await sb.from('poll_votes').delete().eq('message_id', m.id).eq('user_id', S.user.id).eq('option_idx', i);
      else {
        if (!p.multi && mine.size) await sb.from('poll_votes').delete().eq('message_id', m.id).eq('user_id', S.user.id);
        const { error } = await sb.from('poll_votes').insert({ message_id: m.id, chat_id: m.chat_id, user_id: S.user.id, option_idx: i }); if (error) throw error;
      }
      const { data } = await sb.from('poll_votes').select('message_id,user_id,option_idx').eq('message_id', m.id);
      S.votes.set(m.id, data || []); emit('rerender', m.id);
    } catch (e) { toast('No se pudo votar: ' + e.message); }
  };
  return h('div', { class: 'poll' }, h('b', { class: 'poll-q' }, p.q || 'Encuesta'), h('small', { class: 'muted' }, p.multi ? 'Selecciona una o más opciones' : 'Selecciona una opción'),
    (p.o || []).map((o, i) => {
      const n = votes.filter(v => v.option_idx === i).length; const pct = total ? Math.round(n / total * 100) : 0;
      return h('button', { class: 'poll-opt' + (mine.has(i) ? ' on' : ''), style: { '--w': pct + '%' }, onclick: e => { e.stopPropagation(); vote(i); } },
        h('span', { class: 'pbox' }, mine.has(i) ? icon('check', 14) : null), h('span', { class: 'ptxt' }, o), h('span', { class: 'pn' }, n));
    }),
    h('button', { class: 'linkish', onclick: e => { e.stopPropagation(); import('./chat.js').then(c => c.pollVotesSheet(m)); } }, `Ver votos (${total})`));
}

function mediaBlock(m) {
  const md = m.media || {}; const w = md.w || 320, hh = md.h || 240; const ratio = Math.max(0.5, Math.min(1.8, hh / w));
  if (m.view_once && m.sender_id !== S.user.id) {
    const opened = S.vo.has(m.id);
    return h('button', { class: 'vo-pill' + (opened ? ' done' : ''), disabled: opened, onclick: async e => {
      e.stopPropagation();
      viewer(m, { onclose: async () => { S.vo.add(m.id); await sb.from('view_once_opens').insert({ message_id: m.id, user_id: S.user.id }); emit('rerender', m.id); } });
    } }, icon('eye1', 20), opened ? 'Abierto' : (m.kind === 'image' ? 'Foto' : 'Video') + ' · ver una vez');
  }
  if (m.view_once) return h('div', { class: 'vo-pill done' }, icon('eye1', 20), (m.kind === 'image' ? 'Foto' : 'Video') + ' de una vista' + (S.vo.has(m.id) ? ' · abierta' : ''));
  const isVid = m.kind === 'video', usePv = !!(md.pv || m._localPv);
  const box = h('div', { class: 'media' + (isVid ? ' vid' : '') + (md.thumb ? ' ph' : '') + (isVid && !md.thumb && !usePv ? ' nothumb' : ''), style: { aspectRatio: `${w} / ${hh}`, maxHeight: '340px', width: Math.min(300, 300 / Math.max(1, ratio)) + 'px', backgroundImage: md.thumb ? `url(${md.thumb})` : 'none' } });
  if (m.kind === 'gif') box.classList.add('gif');
  // Miniatura difuminada al instante; la vista previa liviana se pide solo cuando la burbuja se acerca a la pantalla.
  // Los videos nunca se descargan para dibujar la burbuja: play y duración aparecen de una.
  if (isVid) box.append(h('button', { class: 'vplay', 'aria-label': 'Reproducir video', onclick: e => { e.stopPropagation(); if (!m._up || m._up.st === 'send') inlinePlay(m, box); } }, icon('play', 28)), md.dur ? h('span', { class: 'vdur' }, fmtDur(md.dur)) : null);
  if (!isVid || usePv) lazy(box, async () => {
    try { let url; try { url = await mediaUrl(m, usePv ? 'pv' : 'full'); } catch (e) { if (!usePv || isVid) throw e; url = await mediaUrl(m, 'full'); } const img = h('img', { src: url, alt: m.body || (isVid ? 'Video' : 'Foto'), decoding: 'async', onload: () => { img.classList.add('in'); box.classList.remove('ph'); } }); box.prepend(img); }
    catch { if (!isVid) box.append(h('span', { class: 'merr' }, 'No disponible')); }
  });
  box.onclick = e => { e.stopPropagation(); if (m._up && m._up.st !== 'send') return; if (box._v) { const t = box._v.currentTime; box._v.pause(); openMedia(m, { autoplay: true, startAt: t }); } else openMedia(m, { autoplay: isVid }); };
  if ((m._up && m._up.st !== 'send') || (m._failed && m._retry)) box.append(upOverlay(m));
  return box;
}
const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); e.target._load?.(); e.target._load = null; } }), { rootMargin: '500px 0px' }) : null;
function lazy(el, fn) { if (!io) return fn(); el._load = fn; io.observe(el); }
async function inlinePlay(m, box) {
  if (box._v) { box._v.paused ? box._v.play() : box._v.pause(); return; }
  const pb = box.querySelector('.vplay'); const ring = h('span', { class: 'up-ring dl spin', style: { '--p': 0 } }); box.append(ring); if (pb) pb.hidden = true;
  try {
    const u = await mediaUrl(m, 'full', p => { ring.classList.remove('spin'); ring.style.setProperty('--p', Math.round(p * 100)); });
    const v = h('video', { src: u, playsInline: true, class: 'vinline', preload: 'auto' }); box._v = v; box.append(v); ring.remove();
    if (box.classList.contains('nothumb')) v.addEventListener('loadeddata', () => { try { const c = document.createElement('canvas'); c.width = 240; c.height = Math.round(240 * v.videoHeight / Math.max(1, v.videoWidth)); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); box.style.backgroundImage = `url(${c.toDataURL('image/jpeg', 0.6)})`; box.classList.remove('nothumb'); } catch {} }, { once: true });
    v.addEventListener('ended', () => { v.remove(); box._v = null; if (pb) pb.hidden = false; });
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
  } catch { ring.remove(); if (pb) pb.hidden = false; toast('No se pudo cargar el video'); }
}
function upOverlay(m) {
  if (m._failed && m._retry) return h('button', { class: 'up-retry', 'aria-label': 'Reintentar envío', onclick: e => { e.stopPropagation(); m._retry(); } }, icon('rotate', 22), h('small', null, 'Reintentar'));
  const p = Math.round((m._up?.p || 0) * 100);
  return h('div', { class: 'up-ov' }, h('span', { class: 'up-ring' + (m._up?.st === 'prep' || !p ? ' spin' : ''), style: { '--p': p }, dataset: { p: p + '%' } }),
    m._up?.st === 'zip' ? h('small', { class: 'up-lbl' }, 'Comprimiendo…') : null,
    m._cancel ? h('button', { class: 'up-x', 'aria-label': 'Cancelar envío', onclick: e => { e.stopPropagation(); m._cancel(); } }, icon('x', 18)) : null);
}
export function shareHow(m) {
  const md = m.media || {}; const mine = m.sender_id === S.user.id;
  return [m.forwarded ? 'Reenviado' : (mine ? 'Enviado por ti' : 'Enviado por ' + nameOf(m.sender_id)), !m.forwarded && HOW[md.src] ? HOW[md.src] : null].filter(Boolean).join(' · ');
}
export async function saveDoc(m) {
  try { toast('Descargando…', 1200); const b = await mediaBlob(m); download(fileName(m.media?.name, m.media?.mime || b.type), b); } catch { toast('No se pudo descargar'); }
}
export async function openDocFor(m) {
  const md = m.media || {}; const v = await import('../../shared/docviewer.js');
  return v.openDoc({ name: md.name || 'Documento', mime: md.mime, size: md.size, pages: md.pages, sub: shareHow(m), getBlob: () => mediaBlob(m),
    onDownload: () => saveDoc(m), onForward: () => import('./chat.js').then(c => c.forwardSheet([m])), onPages: n => { md.pages = n; } });
}
function docCard(m) {
  const md = m.media || {}; const t = docType(md.mime, md.name); const busy = (m._up && m._up.st !== 'send') || (m._failed && m._retry);
  return h('div', { class: 'doc doc2', role: 'button', tabindex: 0, 'aria-label': 'Abrir ' + (md.name || 'documento'), onclick: e => { e.stopPropagation(); if (!busy) openDocFor(m); } },
    h('span', { class: 'doc-ic', style: { '--dc': t.color } }, t.ext),
    h('span', { class: 'doc-info' }, h('b', null, md.name || 'Documento'),
      h('small', null, [t.label, md.pages ? md.pages + (md.pages === 1 ? ' página' : ' páginas') : null, fmtSize(md.size || 0)].filter(Boolean).join(' · ')),
      h('small', { class: 'doc-how' }, shareHow(m))),
    busy ? upOverlay(m) : h('button', { class: 'doc-dl', 'aria-label': 'Descargar ' + (md.name || 'documento'), onclick: e => { e.stopPropagation(); saveDoc(m); } }, icon('download', 20)));
}

export function quoteBlock(q, onClick) {
  if (!q) return h('div', { class: 'quote' }, h('small', null, 'Mensaje no disponible'));
  const thumb = q.media?.thumb && ['image', 'video', 'gif'].includes(q.kind) && !q.view_once ? h('img', { src: q.media.thumb, alt: '' }) : q.kind === 'sticker' ? h('img', { src: stickerUrl(q.meta?.id), alt: '' }) : null;
  return h('div', { class: 'quote', style: { '--h': (q.sender_id ? hueOf(q.sender_id) : 172) }, onclick: e => { e.stopPropagation(); onClick && onClick(q.id); } },
    h('div', null, h('b', null, nameOf(q.sender_id)), h('span', null, previewText(q).slice(0, 160))), thumb);
}
const hueOf = id => hue(id);

// Mensajes corregidos automáticamente: la marca «corregido» abre el original (solo lo ve quien lo escribió) y permite restaurarlo sin confirmaciones
const fixOpen = new Set();
async function restoreOrig(m, orig) {
  try { const enc = isE2E(S.chats.get(m.chat_id)) ? await encryptFor(m.chat_id, orig, m.meta, m.media?.thumb) : null;
    await rpc('edit_message', { p_id: m.id, p_body: enc ? null : orig, p_enc: enc, p_meta: null }); m.body = orig; m.edited_at = new Date().toISOString(); delOrig(m.id); fixOpen.delete(m.id); emit('rerender', m.id); toast('Se restauró tu texto original'); }
  catch (e) { toast('No se pudo restaurar: ' + e.message); }
}
export function msgSig(m) {
  const r = S.reactions.get(m.id); const v = S.votes.get(m.id);
  return [m.id, m.body, m.edited_at, m.deleted_for_all, m._pending, m._failed, m._err, JSON.stringify(m.meta)?.length, m.media?.path, m.media?.thumb?.length, m.media?.w, m._up?.st, m._localPv ? 1 : 0,
    r ? [...r.values()].join('') : '', v ? v.map(x => x.user_id + x.option_idx).join() : '', m.sender_id === S.user.id ? String(m._tick) : '',
    S.stars.has(m.id), getOrig(m.id) ? (fixOpen.has(m.id) ? 2 : 1) : 0, (S.pins.get(m.chat_id) || []).includes(m.id), S.vo.has(m.id), (S.tr?.get(m.id)?.t ?? S.tr?.get(m.id)) || '', m.reply_to ? (findMsg(m.chat_id, m.reply_to)?.body || '') : '', S.profiles.get(m.sender_id)?.display_name].join('|');
}

// ===== Burbuja =====
export function bubble(m, { group, first, onAction, scrollTo }) {
  if (m.kind === 'system') return h('div', { class: 'sys', dataset: { id: m.id } }, h('span', null, systemText(m)));
  const mine = m.sender_id === S.user.id;
  const reacts = S.reactions.get(m.id);
  const content = [];
  const ai = !!m.meta?.ai && !m.deleted_for_all && !m._err; // respuesta de IA DUNA (pedida con @IA)
  const body = ai ? iaBody(m) : m.body;
  if (m.forwarded) content.push(h('div', { class: 'fwd' }, icon('forward', 14), m.meta?.fwd_many ? 'Reenviado muchas veces' : 'Reenviado'));
  if (m.meta?.story) content.push(h('div', { class: 'quote story' }, h('div', null, h('b', null, 'Estado'), h('span', null, m.meta.story.text || 'Foto/Video')), m.meta.story.thumb ? h('img', { src: m.meta.story.thumb, alt: '' }) : null));
  if (m.reply_to && !m.deleted_for_all) content.push(quoteBlock(findMsg(m.chat_id, m.reply_to) || { id: m.reply_to, ...(m.meta?.rq || {}) }, scrollTo));
  let cls = '';
  if (m.deleted_for_all) { content.push(h('i', { class: 'deleted' }, icon('block', 15), mine ? ' Eliminaste este mensaje' : ' Se eliminó este mensaje')); }
  else if (m._err) content.push(h('i', { class: 'deleted' }, icon('lock', 15), ' No se pudo descifrar este mensaje en este dispositivo'));
  else switch (m.kind) {
    case 'gif': if (m.meta?.cat && !m.media) { content.push(h('img', { class: 'gif-cat', src: gifUrl(m.meta.cat), alt: 'GIF', width: 220, height: 192 })); cls = ' has-media'; break; }
    // falls through
    case 'image': case 'video': content.push(mediaBlock(m)); cls = m.view_once ? '' : ' has-media'; if (m.media?.src === 'sticker' && !m.view_once && !m.body) cls = ' has-media sticker-b stk-img'; break;
    case 'voice': case 'audio': content.push(audioPlayer(m)); cls = ' has-audio'; break;
    case 'document': content.push(docCard(m)); break;
    case 'location': content.push(locationCard(m)); cls = ' has-media'; break;
    case 'contact': content.push(contactCard(m)); break;
    case 'poll': content.push(pollCard(m)); break;
    case 'sticker': content.push(h('img', { class: 'sticker', src: stickerUrl(m.meta?.id), alt: m.meta?.label || 'Sticker', width: 140, height: 140 })); cls = ' sticker-b'; break;
  }
  if (m.meta?.lp && !m.deleted_for_all) content.push(linkPreview(m.meta.lp));
  // Sticker animado de un pack (viaja como texto con el emoji de respaldo: un cliente viejo lo ve como emoji normal)
  const pk = m.kind === 'text' && !ai && !m.deleted_for_all && !m._err && typeof m.meta?.stk === 'string' ? m.meta.stk : null;
  if (pk) { content.push(packSticker(pk, m.body)); cls = ' sticker-b pk-b'; }
  const emojiOnly = !pk && m.kind === 'text' && !ai && onlyEmoji(m.body);
  if (body && !pk && !m.deleted_for_all && m.kind !== 'poll') content.push(h('div', { class: 'txt' + (emojiOnly ? ' big aemo' : ''), dataset: emojiOnly ? { ea: emojiAnim(m.body) } : undefined, html: richText(body, mentionMap(m.chat_id)) }));
  const orig = mine && !m.deleted_for_all && m.kind !== 'poll' ? getOrig(m.id) : null;
  if (orig && fixOpen.has(m.id)) content.push(h('div', { class: 'fix-block' }, h('small', null, '✨ Corregido por IA DUNA · tu original'), h('div', { class: 'txt' }, orig),
    h('button', { class: 'fix-undo', onclick: e => { e.stopPropagation(); restoreOrig(m, orig); } }, 'Restaurar original')));
  const trx = S.tr?.get(m.id); const tr = trx?.t ?? trx; if (tr && !m.deleted_for_all) content.push(h('div', { class: 'tr-block' }, h('small', null, trx?.k === 'stt' ? '✨ Transcripción · IA DUNA' : '✨ Traducción · IA DUNA'), tr === '…' ? h('span', { class: 'ia-dots' }, h('i'), h('i'), h('i')) : h('div', { class: 'txt', html: richText(tr) })));
  if (emojiOnly) cls += ' emoji-b';
  const meta = h('span', { class: 'meta' },
    S.stars.has(m.id) ? icon('star', 12, 'mini') : null, (S.pins.get(m.chat_id) || []).includes(m.id) ? icon('pin', 12, 'mini') : null,
    m.expires_at ? icon('timer', 12, 'mini') : null, m.edited_at ? h('em', null, 'editado') : null, orig ? h('button', { class: 'fix-chip', 'aria-label': 'Corregido por IA DUNA: ver original', 'aria-expanded': String(fixOpen.has(m.id)), onclick: e => { e.stopPropagation(); fixOpen.has(m.id) ? fixOpen.delete(m.id) : fixOpen.add(m.id); emit('rerender', m.id); } }, '✨ corregido') : null, fmtTime(m.created_at), mine && !m.deleted_for_all ? ticks(m, 15) : null);
  content.push(meta);
  const b = h('div', { class: 'bubble' + cls + (first ? ' first' : '') + (ai ? ' ai' : '') },
    ai ? h('b', { class: 'sender ia-label' }, '✨ IA DUNA', group || !mine ? h('small', null, ' · para ' + ((m.meta?.rq?.sender_id || m.sender_id) === S.user.id ? 'ti' : nameOf(m.meta?.rq?.sender_id || m.sender_id))) : null) :
    group && !mine && first ? h('b', { class: 'sender', style: { color: `hsl(${hueOf(m.sender_id || 'x')} 65% var(--name-l))` } }, nameOf(m.sender_id)) : null,
    content,
    h('button', { class: 'b-more', 'aria-label': 'Opciones del mensaje', onclick: e => { e.stopPropagation(); onAction(m, e.currentTarget); } }, icon('back', 16)));
  if (m._failed) b.append(h('button', { class: 'retry', onclick: e => { e.stopPropagation(); onAction(m, e.currentTarget, 'retry'); } }, 'No se envió · ', m._error || '', ' Toca para reintentar'));
  const row = h('div', { class: 'mrow' + (mine ? ' me' : '') + (first ? ' first' : ''), dataset: { id: m.id } },
    group && !mine ? (first ? avatar(S.profiles.get(m.sender_id) || { id: m.sender_id }, 30) : h('span', { class: 'av-sp' })) : null,
    h('div', { class: 'bcol' }, b, reacts && reacts.size ? reactionPills(m, reacts, onAction) : null));
  // gestos: doble clic / doble toque = reaccionar, deslizar = responder, mantener = menú
  b.addEventListener('dblclick', e => { e.preventDefault(); onAction(m, b, 'react'); });
  b.addEventListener('contextmenu', e => { e.preventDefault(); onAction(m, { x: e.clientX, y: e.clientY }); });
  let sx = 0, sy = 0, lp, dx = 0;
  b.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; lp = setTimeout(() => { navigator.vibrate?.(12); onAction(m, b); }, 480); }, { passive: true });
  b.addEventListener('touchmove', e => { dx = e.touches[0].clientX - sx; if (Math.abs(dx) > 8 || Math.abs(e.touches[0].clientY - sy) > 8) clearTimeout(lp); if (dx > 0 && dx < 90) b.style.transform = `translateX(${dx}px)`; }, { passive: true });
  b.addEventListener('touchend', () => { clearTimeout(lp); b.style.transform = ''; if (dx > 60) onAction(m, b, 'reply'); });
  if (m.meta?.fx) fxWatch(row, m);
  return row;
}
function reactionPills(m, reacts, onAction) {
  const counts = {}; for (const e of reacts.values()) counts[e] = (counts[e] || 0) + 1;
  const mineR = reacts.get(S.user.id);
  return h('button', { class: 'reacts' + (mineR ? ' mine' : ''), onclick: e => { e.stopPropagation(); onAction(m, e.currentTarget, 'reactions'); } },
    Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([e]) => h('span', null, e)), reacts.size > 1 ? h('small', null, reacts.size) : null);
}
const NET_NAMES = { youtube: 'YouTube', tiktok: 'TikTok', kick: 'Kick', facebook: 'Facebook', instagram: 'Instagram', x: 'X' };
function linkPreview(lp) {
  if (lp.net && NET_NAMES[lp.net]) return h('a', { class: 'lp soc net-' + lp.net, href: lp.url, 'data-net': lp.net },
    h('div', { class: 'soc-thumb' + (lp.img ? '' : ' empty') }, lp.img ? h('img', { src: lp.img, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: e => e.target.remove() }) : null, h('span', { class: 'soc-play' }, icon('play', 20)), h('span', { class: 'soc-badge' }, NET_NAMES[lp.net])),
    h('div', null, h('b', null, lp.title || 'Publicación de ' + NET_NAMES[lp.net]), lp.desc ? h('small', null, lp.desc) : null, h('small', { class: 'lp-host' }, 'Se ve aquí en DUNA · puede incluir anuncios de la plataforma')));
  return h('a', { class: 'lp', href: lp.url, target: '_blank', rel: 'noopener noreferrer' }, lp.img ? h('img', { src: lp.img, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: e => e.target.remove() }) : null,
    h('div', null, h('b', null, lp.title || lp.url), lp.desc ? h('small', null, lp.desc.slice(0, 140)) : null, h('small', { class: 'lp-host' }, (() => { try { return new URL(lp.url).hostname; } catch { return ''; } })())));
}
function mentionMap(chatId) {
  const out = {}; const mem = S.members.get(chatId); if (!mem) return out;
  for (const id of mem.keys()) { const p = id === S.user.id ? S.me : S.profiles.get(id); if (p?.username) out[p.username] = p.alias || p.display_name; }
  return out;
}
