// Sticker animado de un mensaje (carga el pack bajo demanda: el chat no paga por stickers que no ve).
import { h } from '../../shared/ui.js';
import { stillStickers, is18, can18 } from './prefs.js';
let P = null;
function gate18(id, emoji, size) {
  const b = h('button', { class: 'stk18-ph', type: 'button', dataset: { stk: id }, style: { width: size + 'px', height: Math.round(size * .7) + 'px' }, onclick: async () => { const { ask18 } = await import('./age18.js'); if (await ask18()) b.replaceWith(packSticker(id, emoji, size)); } },
    h('span', { class: 'stk18-e' }, emoji || '🔞'), h('b', null, 'Sticker +18'), h('small', null, 'Toca para ver (solo mayores de 18)'));
  return b;
}
export function packSticker(id, emoji, size = 140) {
  if (is18(id) && !can18()) return gate18(id, emoji, size);
  const im = h('img', { class: 'sticker pk', alt: emoji || 'Sticker', width: size, height: size, decoding: 'async', dataset: { stk: id } });
  const fb = () => { const t = h('span', { class: 'txt big stk-fb' }, emoji || '✨'); im.replaceWith(t); };
  const set = () => { if (is18(id)) return import('./packs18.js').then(m => { if (!m.STK18_BY_ID[id]) return fb(); im.src = m.packUrl18(id, stillStickers()); im.title = im.alt = m.STK18_BY_ID[id].label; }); if (!P.STK_BY_ID[id]) { const t = h('span', { class: 'txt big stk-fb' }, emoji || '✨'); im.replaceWith(t); return; } im.src = P.packUrl(id, stillStickers()); im.title = P.STK_BY_ID[id].label; im.alt = P.STK_BY_ID[id].label; };
  if (P) set(); else import('./packs.js').then(m => { P = m; set(); });
  return im;
}
