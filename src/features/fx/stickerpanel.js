// Pestaña «Animados» del panel de stickers: 6 packs (44 stickers). Solo se dibuja un pack a la vez (liviano en teléfonos modestos).
import { h, toast } from '../../shared/ui.js';
import { PACKS, STK, packUrl } from './packs.js';
import { stillStickers, FX_BY_ID, fxPrefs } from './prefs.js';
export function packPanel({ onSend, onPick }) {
  const chips = h('div', { class: 'pk-chips', role: 'tablist' }); const grid = h('div', { class: 'pk-grid', id: 'pk-grid' }); let cur = PACKS[0].id;
  const draw = () => {
    chips.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.pk === cur)); grid.innerHTML = ''; const still = stillStickers();
    for (const s of STK.filter(x => x.pack === cur)) {
      let lp = 0;
      const b = h('button', { class: 'pk-s', type: 'button', dataset: { stk: s.id }, title: s.label + ' · ' + (FX_BY_ID[s.fx]?.label || ''),
        onclick: () => { if (lp === 2) { lp = 0; return; } onSend(s); }, oncontextmenu: e => { e.preventDefault(); lp = 1; onPick(s); } },
        h('img', { src: packUrl(s.id, still), alt: s.label, width: 72, height: 72, loading: 'lazy', decoding: 'async' }), h('small', null, s.label));
      b.addEventListener('touchstart', () => { lp = 0; b._t = setTimeout(() => { lp = 2; navigator.vibrate?.(10); onPick(s); }, 520); }, { passive: true });
      ['touchend', 'touchmove', 'touchcancel'].forEach(ev => b.addEventListener(ev, () => clearTimeout(b._t), { passive: true }));
      grid.append(b);
    }
  };
  for (const p of PACKS) chips.append(h('button', { type: 'button', role: 'tab', dataset: { pk: p.id }, title: p.desc, onclick: () => { cur = p.id; draw(); } }, p.icon + ' ' + p.name));
  draw();
  return h('div', { class: 'pk-wrap', id: 'pk-wrap' }, h('h4', null, '✨ Animados · con efectos'), chips, grid, h('p', { class: 'fine' }, 'Mantén presionado un sticker para elegir otro efecto. ' + (fxPrefs().on ? '' : 'Los efectos están apagados en Ajustes.')));
}
