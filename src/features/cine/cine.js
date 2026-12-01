// Cine: películas de dominio público o Creative Commons desde Internet Archive. La lista destacada está verificada a mano
// (public.cine_titles, se actualiza sin publicar la app) y la búsqueda solo trae obras publicadas antes de 1930 marcadas
// como dominio público, que el servidor vuelve a revisar antes de reproducir. Siempre se muestra la licencia y la atribución.
import { h, icon, toast, debounce } from '../../shared/ui.js';
import { ensureCss, feed, local, img, empty, loading, batched } from '../../shared/kit.js';
import { openContent, registerViewer } from '../../shared/reader.js';
import { sb } from '../../services/sb.js';
// El servidor revisa año y licencia de cada resultado de búsqueda y elige el archivo mp4 (respuesta sin 'items', por eso no usa feed).
async function itemSrc(id) {
  const { data, error } = await sb.functions.invoke('descubrir', { body: { type: 'cine-item', id } });
  if (error || !data?.src) { let m = 'Esta película no se puede reproducir en DUNA.'; try { m = (await error.context.json()).error || m; } catch {} throw new Error(m); }
  return data;
}
let listEl = null, q = '';
const seen = () => local.get('cine-pos', {});
registerViewer('cine', (ctx, m) => {
  dispatchEvent(new Event('duna:media'));
  ctx.layer.classList.add('rd-media', 'cine-layer');
  const box = h('div', { class: 'rd-player cine-player' }, h('div', { class: 'spinner' }));
  const lic = h('div', { class: 'cine-lic', role: 'note' },
    h('b', null, m.t + (m.y ? ' (' + m.y + ')' : '')),
    h('p', null, '📜 ', h('a', { href: m.licu, target: '_blank', rel: 'noopener' }, m.lic), ' · ', m.attr),
    m.basis ? h('p', { class: 'fine' }, m.basis) : null,
    h('p', { class: 'fine' }, 'Fuente: ', h('a', { href: m.page, target: '_blank', rel: 'noopener' }, 'Internet Archive'), m.mb ? ` · archivo de ${m.mb} MB (usa Wi‑Fi si puedes)` : ''));
  ctx.body.append(box, lic);
  const play = src => {
    box.innerHTML = '';
    const v = h('video', { src, controls: true, playsinline: true, preload: 'metadata', poster: m.i, class: 'cine-video' });
    const pos = seen()[m.id]; if (pos > 30) v.addEventListener('loadedmetadata', () => { v.currentTime = pos; }, { once: true });
    let last = 0; v.addEventListener('timeupdate', () => { if (Math.abs(v.currentTime - last) > 15) { last = v.currentTime; const s = seen(); s[m.id] = Math.floor(v.currentTime); local.set('cine-pos', s); } });
    v.addEventListener('error', () => { box.innerHTML = ''; box.append(h('div', { class: 'soc-none' }, h('p', null, 'No se pudo reproducir esta película ahora. Revisa tu conexión e intenta de nuevo.'))); });
    box.append(v);
  };
  if (m.src) play(m.src);
  else itemSrc(m.id).then(r => { m.mb = r.mb; play(r.src); }).catch(e => { box.innerHTML = ''; box.append(h('div', { class: 'soc-none' }, h('p', null, e.message))); });
});
export const watchMovie = m => openContent({ kind: 'cine', url: m.page, title: m.t, sub: (m.y || '') + ' · ' + m.lic, ...m });
function card(m) {
  return h('article', { class: 'cine-card', role: 'listitem', tabindex: 0, dataset: { id: m.id }, onclick: () => watchMovie(m), onkeydown: e => e.key === 'Enter' && watchMovie(m) },
    h('div', { class: 'cine-poster' }, img(m.i), h('span', { class: 'vd-play' }, icon('play', 20)), m.ok ? h('span', { class: 'cine-ok' }, '✓ Verificada') : null),
    h('div', { class: 'cine-txt' }, h('h3', null, m.t), h('small', null, [m.y, m.g, m.rt].filter(Boolean).join(' · ')), h('small', { class: 'cine-l' }, m.lic)));
}
async function load() {
  listEl.innerHTML = ''; listEl.append(loading());
  try {
    const items = q ? await feed({ type: 'cine-buscar', q }, 30 * 60e3) : await feed({ type: 'cine' }, 30 * 60e3);
    listEl.innerHTML = '';
    if (!items.length) return listEl.append(empty(q ? 'No hay películas libres con esa búsqueda.' : 'No hay películas ahora.', 'film'));
    if (q) listEl.append(h('p', { class: 'fine cine-hint' }, 'Resultados del archivo: obras publicadas antes de 1930 marcadas como dominio público. DUNA revisa cada una antes de reproducirla.'));
    const grid = h('div', { class: 'cine-grid', role: 'list' }); listEl.append(grid); batched(grid, items, card, 12);
  } catch (e) { listEl.innerHTML = ''; listEl.append(empty(e.message, 'film'), h('button', { class: 'btn ghost sm center-b', onclick: load }, 'Reintentar')); }
}
export async function renderCine(side, head) {
  await ensureCss();
  q = ''; listEl = h('div', { id: 'cine-list' });
  side.append(head('Cine libre', []),
    h('div', { class: 'searchbar' }, icon('search', 18), h('input', { type: 'search', id: 'cine-q', placeholder: 'Buscar clásicos (antes de 1930)', 'aria-label': 'Buscar películas', oninput: debounce(e => { q = e.target.value.trim(); if (!q || q.length > 2) load(); }, 450) })),
    listEl,
    h('p', { class: 'fine center dsc-foot' }, 'Películas de dominio público o con licencia Creative Commons, servidas por Internet Archive. Cada ficha muestra su licencia y atribución.'));
  load();
}
