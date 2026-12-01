// Traductor con MyMemory (API pública y gratuita, sin clave; límite diario por dispositivo). Sin internet no traduce.
import { h, toast, copyText, debounce } from '../../../shared/ui.js';
import { local } from '../../../shared/kit.js';
const L = { es: 'Español', en: 'Inglés', pt: 'Portugués', fr: 'Francés', it: 'Italiano', de: 'Alemán', zh: 'Chino', ja: 'Japonés', ko: 'Coreano', ar: 'Árabe', ru: 'Ruso' };
export function mount(ctx) {
  const pref = local.get('tr-pair', ['es', 'en']);
  const sel = v => h('select', { 'aria-label': 'Idioma' }, Object.entries(L).map(([k, l]) => h('option', { value: k, selected: k === v }, l)));
  const a = sel(pref[0]), b = sel(pref[1]);
  const src = h('textarea', { id: 'tr-in', rows: 4, maxlength: 500, placeholder: 'Escribe o pega el texto (máx. 500 caracteres)' });
  const out = h('div', { class: 'tr-out', id: 'tr-out', 'aria-live': 'polite' });
  let seq = 0;
  const go = async () => {
    const q = src.value.trim(); out.innerHTML = ''; if (!q) return; if (a.value === b.value) return out.append(h('p', { class: 'muted' }, 'Elige dos idiomas distintos.'));
    local.set('tr-pair', [a.value, b.value]); const my = ++seq; out.append(h('div', { class: 'spinner' }));
    try {
      const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${a.value}|${b.value}`).then(r => r.json());
      if (my !== seq) return; out.innerHTML = '';
      if (r.responseStatus !== 200 && r.responseStatus !== '200') throw new Error(/LIMIT|QUOTA/i.test(r.responseDetails || '') ? 'Se acabó el cupo gratuito de hoy. Intenta mañana.' : (r.responseDetails || 'No se pudo traducir'));
      // La memoria de traducción a veces trae coincidencias con palabras de más (nombres propios de otros textos):
      // entre las mejores coincidencias se prefiere la de longitud más parecida al original.
      const wc = x => String(x || '').trim().split(/\s+/).length, n = wc(q);
      const best = Math.max(r.responseData?.match || 0, ...(r.matches || []).map(m => +m.match || 0));
      const cands = [{ translation: r.responseData?.translatedText, match: r.responseData?.match }, ...(r.matches || [])].filter(m => m.translation && (+m.match || 0) >= best - 0.03);
      cands.sort((x, y) => Math.abs(wc(x.translation) - n) - Math.abs(wc(y.translation) - n) || (+y.match || 0) - (+x.match || 0));
      const t = (cands[0]?.translation || r.responseData?.translatedText || '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
      out.append(h('p', { class: 'tr-txt' }, t), h('button', { class: 'btn ghost sm', onclick: () => { copyText(t); } }, 'Copiar'));
    } catch (e) { if (my === seq) { out.innerHTML = ''; out.append(h('p', { class: 'muted' }, e.message || 'Sin conexión')); } }
  };
  src.addEventListener('input', debounce(go, 700)); a.onchange = b.onchange = go;
  ctx.body.append(h('div', { class: 'ap' }, h('div', { class: 'fx-form' }, a, h('button', { class: 'btn ghost sm', 'aria-label': 'Intercambiar', onclick: () => { const x = a.value; a.value = b.value; b.value = x; const t = out.querySelector('.tr-txt')?.textContent; if (t) src.value = t; go(); } }, '⇄'), b), src, out,
    h('p', { class: 'fine' }, 'Traducción automática de MyMemory (servicio público gratuito). No envíes datos sensibles; puede tener errores.')));
}
