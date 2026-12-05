// Pestaña «Animados» del panel de stickers: 6 packs generales (44) + 6 packs +18 (57, tras confirmar edad). Se dibuja un pack a la vez.
import { h } from '../../shared/ui.js';
import { PACKS, STK, packUrl } from './packs.js';
import { stillStickers, FX_BY_ID, fxPrefs, can18 } from './prefs.js';
export function packPanel({ onSend, onPick }) {
  const chips = h('div', { class: 'pk-chips', role: 'tablist' }); const grid = h('div', { class: 'pk-grid', id: 'pk-grid' }); let cur = PACKS[0].id; let M18 = null;
  const find = () => (M18 && cur.startsWith('x-') ? { list: M18.STK18, url: M18.packUrl18 } : { list: STK, url: packUrl });
  const draw = () => {
    chips.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.pk === cur)); grid.innerHTML = ''; const still = stillStickers(); const { list, url } = find();
    for (const s of list.filter(x => x.pack === cur)) {
      let lp = 0;
      const b = h('button', { class: 'pk-s', type: 'button', dataset: { stk: s.id }, title: s.label + ' · ' + (FX_BY_ID[s.fx]?.label || ''),
        onclick: () => { if (lp === 2) { lp = 0; return; } onSend(s); }, oncontextmenu: e => { e.preventDefault(); lp = 1; onPick(s); } },
        h('img', { src: url(s.id, still), alt: s.label, width: 72, height: 72, loading: 'lazy', decoding: 'async' }), h('small', null, s.label));
      b.addEventListener('touchstart', () => { lp = 0; b._t = setTimeout(() => { lp = 2; navigator.vibrate?.(10); onPick(s); }, 520); }, { passive: true });
      ['touchend', 'touchmove', 'touchcancel'].forEach(ev => b.addEventListener(ev, () => clearTimeout(b._t), { passive: true }));
      grid.append(b);
    }
  };
  const chip = (p, plus) => h('button', { type: 'button', role: 'tab', dataset: { pk: p.id }, title: p.desc, onclick: () => { cur = p.id; draw(); } }, p.icon + ' ' + p.name, plus ? h('i', { class: 'pk18' }, '+18') : null);
  const build = () => {
    chips.innerHTML = ''; for (const p of PACKS) chips.append(chip(p));
    if (M18 && can18()) for (const p of M18.PACKS18) chips.append(chip(p, true));
    else chips.append(h('button', { type: 'button', class: 'pk-lock', id: 'pk-lock', title: 'Humo, rumba, memes y picardía: solo mayores de 18', onclick: async () => { const { ask18 } = await import('./age18.js'); if (await ask18()) { M18 ||= await import('./packs18.js'); build(); cur = M18.PACKS18[0].id; draw(); } } }, '🔞 Stickers +18'));
  };
  build(); draw();
  if (can18()) import('./packs18.js').then(m => { M18 = m; build(); draw(); });
  return h('div', { class: 'pk-wrap', id: 'pk-wrap' }, h('h4', null, '✨ Animados · con efectos'), chips, grid, h('p', { class: 'fine' }, 'Mantén presionado un sticker para elegir otro efecto. ' + (fxPrefs().on ? '' : 'Los efectos están apagados en Ajustes. ') + 'Los packs +18 se activan en Ajustes › Efectos y stickers.'));
}
