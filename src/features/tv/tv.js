// TV: señales oficiales en vivo de Caracol, RCN y sus noticieros por YouTube. El servidor (función descubrir) resuelve el id
// del video en vivo y comprueba que sea del canal oficial y embebible; aquí solo se muestra con el reproductor oficial de
// YouTube (modo privacidad, dentro de DUNA). DUNA no pone anuncios ni los bloquea: «Puede incluir anuncios de la plataforma».
import { h, icon, toast } from '../../shared/ui.js';
import { ensureCss, feed, img, empty, loading } from '../../shared/kit.js';
import { openContent } from '../../shared/reader.js';
import { adsLabel } from '../../shared/ytpremium.js';
export const ADS = 'Puede incluir anuncios de la plataforma';
let listEl = null;
export function watchChannel(c) {
  if (!c.live || !c.v) return toast(c.title + ': sin señal en este momento. Intenta más tarde.');
  openContent({ kind: 'video', url: 'https://www.youtube.com/watch?v=' + c.v, title: c.title, sub: 'En vivo · YouTube oficial' });
}
function card(c) {
  return h('article', { class: 'tv-card' + (c.live ? '' : ' off'), role: 'listitem', tabindex: 0, dataset: { ch: c.id }, onclick: () => watchChannel(c), onkeydown: e => e.key === 'Enter' && watchChannel(c) },
    h('div', { class: 'vd-th tv-th' }, c.live ? img(c.i || `https://i.ytimg.com/vi/${c.v}/hqdefault.jpg`) : h('div', { class: 'tv-off' }, icon('tv', 36)),
      h('span', { class: 'tv-badge ' + (c.live ? 'live' : 'off') }, c.live ? '● EN VIVO' : 'Sin señal ahora')),
    h('div', { class: 'tv-txt' }, h('h3', null, c.title), h('small', null, c.live ? (c.t || 'Señal oficial en YouTube') : 'El canal no está transmitiendo en este momento'),
      c.how === 'oembed' ? h('small', { class: 'tv-note' }, 'Señal 24 h (último live oficial confirmado)') : null));
}
async function load(force) {
  listEl.innerHTML = ''; listEl.append(loading());
  try {
    const items = await feed({ type: 'tv' }, force ? 0 : 5 * 60e3);
    listEl.innerHTML = '';
    if (!items.length) return listEl.append(empty('No hay canales configurados.', 'tv'));
    for (const g of ['Caracol', 'RCN']) {
      const xs = items.filter(c => c.group === g); if (!xs.length) continue;
      listEl.append(h('h4', { class: 'tv-group' }, g), h('div', { class: 'vd-list tv-list', role: 'list' }, xs.map(card)));
    }
  } catch (e) { listEl.innerHTML = ''; listEl.append(empty(e.message, 'tv'), h('button', { class: 'btn ghost sm center-b', onclick: () => load(true) }, 'Reintentar')); }
}
export async function renderTV(side, head) {
  await ensureCss();
  listEl = h('div', { id: 'tv-list' });
  side.append(head('TV en vivo', [h('button', { class: 'icon-btn', title: 'Actualizar', 'aria-label': 'Actualizar', onclick: () => load(true) }, icon('rotate'))]),
    h('p', { class: 'tv-ads' }, icon('info', 14), h('span', null, adsLabel(ADS) + ' · Señales oficiales de cada canal en YouTube')),
    listEl,
    h('p', { class: 'fine center dsc-foot' }, 'La señal digital de YouTube de cada canal puede no ser toda la programación de la TV abierta. DUNA solo muestra transmisiones oficiales y embebibles; nunca listas IPTV.'));
  load();
}
