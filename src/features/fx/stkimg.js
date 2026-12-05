// Sticker animado de un mensaje (carga el pack bajo demanda: el chat no paga por stickers que no ve).
import { h } from '../../shared/ui.js';
import { stillStickers, is18, can18 } from './prefs.js';
let P = null;
// v120: solo se animan los muñecos que se ven (IntersectionObserver) y como máximo CAP a la vez (los más recientes en pantalla);
// los demás muestran su versión quieta → el chat no gasta batería en stickers que no se ven.
const CAP = 4, W = new Set(); let io = null;
function refresh() {
  const vis = []; for (const el of W) { if (!el.isConnected) { W.delete(el); io?.unobserve(el); continue; } if (el._vis) vis.push(el); }
  vis.sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1)); const on = new Set(vis.slice(-CAP)); const st = stillStickers();
  for (const el of W) { const want = on.has(el) && !st; if (el._mode !== want && el._url) { el._mode = want; el.src = el._url(!want); el.dataset.anim = want ? '1' : '0'; } }
}
function watch(im, url) { im._url = url; W.add(im); io ||= new IntersectionObserver(es => { for (const e of es) e.target._vis = e.isIntersecting; refresh(); }, { rootMargin: '60px' }); io.observe(im); im.src = url(true); }
(window.__duna ||= {}).stkAnim = () => [...W].filter(e => e.isConnected && e.dataset.anim === '1').length;
function gate18(id, emoji, size) {
  const b = h('button', { class: 'stk18-ph', type: 'button', dataset: { stk: id }, style: { width: size + 'px', height: Math.round(size * .7) + 'px' }, onclick: async () => { const { ask18 } = await import('./age18.js'); if (await ask18()) b.replaceWith(packSticker(id, emoji, size)); } },
    h('span', { class: 'stk18-e' }, emoji || '🔞'), h('b', null, 'Sticker +18'), h('small', null, 'Toca para ver (solo mayores de 18)'));
  return b;
}
export function packSticker(id, emoji, size = 176) {
  if (is18(id) && !can18()) return gate18(id, emoji, size);
  const im = h('img', { class: 'sticker pk', alt: emoji || 'Sticker', width: size, height: size, decoding: 'async', dataset: { stk: id } });
  const fb = () => { const t = h('span', { class: 'txt big stk-fb' }, emoji || '✨'); im.replaceWith(t); };
  const set = () => { if (is18(id)) return import('./packs18.js').then(m => { if (!m.STK18_BY_ID[id]) return fb(); watch(im, st => m.packUrl18(id, st)); im.title = im.alt = m.STK18_BY_ID[id].label; }); if (!P.STK_BY_ID[id]) { const t = h('span', { class: 'txt big stk-fb' }, emoji || '✨'); im.replaceWith(t); return; } watch(im, st => P.packUrl(id, st)); im.title = P.STK_BY_ID[id].label; im.alt = P.STK_BY_ID[id].label; };
  if (P) set(); else import('./packs.js').then(m => { P = m; set(); });
  return im;
}
