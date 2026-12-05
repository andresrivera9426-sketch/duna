// «Enviar con efecto» (mantén presionado el botón Enviar): rejilla de efectos con vista previa y botón para enviar.
import { h, sheet } from '../../shared/ui.js';
import { EFFECTS, FX_BY_ID } from './prefs.js';
export function fxPicker({ title = 'Enviar con efecto', preview, onSend, current = null }) {
  let sel = current || null; let s;
  const info = h('p', { class: 'fine', id: 'fxp-info' }, 'Toca un efecto para verlo. Se verá en la pantalla de quien lo recibe, una sola vez.');
  const go = h('button', { class: 'btn primary', id: 'fxp-send', disabled: !sel, onclick: () => { s.close(); s.el?.remove(); onSend(sel); } }, 'Enviar con efecto');
  const grid = h('div', { class: 'fxp-grid', id: 'fxp-grid' }, EFFECTS.map(e => h('button', { class: 'fxp-it' + (sel === e.id ? ' on' : ''), type: 'button', dataset: { fx: e.id }, onclick: ev => {
    sel = e.id; grid.querySelectorAll('.fxp-it').forEach(b => b.classList.toggle('on', b === ev.currentTarget)); go.disabled = false; info.textContent = e.icon + ' ' + e.label; preview?.(e.id); } },
    h('span', { class: 'fxp-ic' }, e.icon), h('small', null, e.label))));
  s = sheet(title, h('div', { class: 'form fxp' }, grid, info, go));
  return s;
}
export const fxLabel = id => (FX_BY_ID[id] ? FX_BY_ID[id].icon + ' ' + FX_BY_ID[id].label : '');
