// Sticker animado de un mensaje (carga el pack bajo demanda: el chat no paga por stickers que no ve).
import { h } from '../../shared/ui.js';
import { stillStickers } from './prefs.js';
let P = null;
export function packSticker(id, emoji, size = 140) {
  const im = h('img', { class: 'sticker pk', alt: emoji || 'Sticker', width: size, height: size, decoding: 'async', dataset: { stk: id } });
  const set = () => { if (!P.STK_BY_ID[id]) { const t = h('span', { class: 'txt big stk-fb' }, emoji || '✨'); im.replaceWith(t); return; } im.src = P.packUrl(id, stillStickers()); im.title = P.STK_BY_ID[id].label; im.alt = P.STK_BY_ID[id].label; };
  if (P) set(); else import('./packs.js').then(m => { P = m; set(); });
  return im;
}
