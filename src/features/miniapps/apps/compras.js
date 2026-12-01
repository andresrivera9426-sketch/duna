// Lista de compras (sin internet, se guarda en este teléfono). Se puede copiar para mandarla por chat.
import { h, toast, copyText } from '../../../shared/ui.js';
import { local } from '../../../shared/kit.js';
export function mount(ctx) {
  const get = () => local.get('compras', []), set = l => local.set('compras', l.slice(0, 200));
  const inp = h('input', { type: 'text', id: 'cp-in', placeholder: 'Agregar (ej.: 2 libras de arroz)', maxlength: 80, onkeydown: e => e.key === 'Enter' && add() });
  const list = h('ul', { class: 'cp-list', id: 'cp-list' });
  const add = () => { const t = inp.value.trim(); if (!t) return; set([{ t, ok: false }, ...get()]); inp.value = ''; draw(); inp.focus(); };
  const draw = () => {
    const l = get(); list.innerHTML = '';
    if (!l.length) list.append(h('li', { class: 'muted' }, 'La lista está vacía.'));
    l.forEach((x, i) => list.append(h('li', { class: x.ok ? 'ok' : '' }, h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: x.ok, onchange: () => { const n = get(); n[i].ok = !n[i].ok; set(n); draw(); } }), h('span', null, x.t)))));
  };
  ctx.body.append(h('div', { class: 'ap' }, h('div', { class: 'fx-form' }, inp, h('button', { class: 'btn primary sm', id: 'cp-add', onclick: add }, 'Agregar')), list,
    h('div', { class: 'fx-form' },
      h('button', { class: 'btn ghost sm', onclick: () => { const l = get(); if (!l.length) return; copyText('🛒 Lista de compras\n' + l.map(x => (x.ok ? '✅ ' : '▫️ ') + x.t).join('\n')); } }, 'Copiar lista'),
      h('button', { class: 'btn ghost sm', onclick: () => { set(get().filter(x => !x.ok)); draw(); } }, 'Quitar lo comprado')),
    h('p', { class: 'fine' }, 'Se guarda solo en este teléfono.')));
  draw();
}
