// Dividir la cuenta (sin internet): total, propina y personas, con partes iguales o por consumo.
import { h, toast, copyText } from '../../../shared/ui.js';
const cop = n => '$' + Math.round(n).toLocaleString('es-CO');
const num = v => +String(v).replace(/\D/g, '') || 0;
const money = (id, ph) => h('input', { type: 'text', id, inputmode: 'numeric', placeholder: ph, oninput: e => { const d = e.target.value.replace(/\D/g, ''); e.target.value = d ? (+d).toLocaleString('es-CO') : ''; } });
export function mount(ctx) {
  const total = money('dv-total', 'Total de la cuenta');
  const tip = h('select', { id: 'dv-tip', 'aria-label': 'Propina' }, [0, 5, 10, 15].map(p => h('option', { value: p, selected: p === 10 }, p ? `Propina ${p}%` : 'Sin propina')));
  const ppl = h('input', { type: 'number', id: 'dv-n', min: 1, max: 50, value: 2, 'aria-label': 'Personas' });
  const round = h('input', { type: 'checkbox', id: 'dv-round', checked: true });
  const out = h('div', { class: 'fx-res', id: 'dv-out' });
  const calc = () => {
    const t = num(total.value), p = +tip.value, n = Math.max(1, Math.min(50, +ppl.value || 1));
    const all = t * (1 + p / 100); let each = all / n; if (round.checked) each = Math.ceil(each / 100) * 100;
    out.innerHTML = '';
    if (!t) return out.append(h('small', null, 'Escribe el total para calcular.'));
    const txt = `Cuenta: ${cop(t)}${p ? ` + propina ${p}% (${cop(t * p / 100)})` : ''} = ${cop(all)}. Somos ${n}: ${cop(each)} cada uno.`;
    out.append(h('b', null, `${cop(each)} por persona`), h('small', null, `Total con propina ${cop(all)}${round.checked && each * n > all ? ` · sobran ${cop(each * n - all)} por redondeo` : ''}`),
      h('button', { class: 'btn ghost sm', onclick: () => { copyText(txt); } }, 'Copiar resumen'));
  };
  [total, tip, ppl, round].forEach(e => e.addEventListener('input', calc));
  ctx.body.append(h('div', { class: 'ap' }, total, h('div', { class: 'fx-form' }, tip, h('label', null, 'Personas ', ppl)), h('label', { class: 'switch' }, round, h('span', null, 'Redondear a la centena')), out,
    h('p', { class: 'fine' }, 'En Colombia la propina (servicio) es voluntaria. DUNA solo calcula: no cobra ni mueve dinero.')));
  calc();
}
