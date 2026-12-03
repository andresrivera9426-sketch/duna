// Cine: cartelera de Colombia, próximos estrenos, lo nuevo en plataformas y tendencias (TMDB + JustWatch vía servidor, con
// tráiler oficial de YouTube y "dónde verla"). DUNA no transmite estrenos: abre los cines y plataformas oficiales.
// "Películas completas gratis": películas enteras de canales oficiales de YouTube (distribuidoras o dueños de los derechos),
// revisadas por el servidor (más de 60 min, insertables, disponibles en Colombia) y completadas con TMDB cuando coinciden.
// Sección secundaria "Clásicos gratis": películas completas de dominio público o CC desde Internet Archive (lista verificada
// en public.cine_titles y búsqueda limitada a obras anteriores a 1930 que el servidor vuelve a revisar).
import { h, icon, toast, debounce } from '../../shared/ui.js';
import { ensureCss, feed, local, img, empty, loading, batched } from '../../shared/kit.js';
import { openContent, registerViewer, socialOf } from '../../shared/reader.js';
import { ytMode, ytPoster, ytTrack, ytContinueBtn, adsLabel, ADS as ADS_BASE } from '../../shared/ytpremium.js';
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
// ===== Clásicos gratis (sección secundaria) =====
function renderClasicos(host) {
  q = ''; listEl = h('div', { id: 'cine-list' });
  host.append(h('div', { class: 'searchbar' }, icon('search', 18), h('input', { type: 'search', id: 'cine-q', placeholder: 'Buscar clásicos (antes de 1930)', 'aria-label': 'Buscar películas clásicas', oninput: debounce(e => { q = e.target.value.trim(); if (!q || q.length > 2) load(); }, 450) })),
    listEl, h('p', { class: 'fine center dsc-foot' }, 'Películas completas de dominio público o con licencia Creative Commons, servidas por Internet Archive. Cada ficha muestra su licencia y atribución.'));
  load();
}

// ===== Cartelera y estrenos (TMDB, región Colombia) =====
const CINES = [
  { n: 'Cine Colombia', url: 'https://www.cinecolombia.com/', c: '#E30613' },
  { n: 'Cinemark', url: 'https://www.cinemark.com.co/', c: '#B5121B' },
  { n: 'Cineprox (antes Procinal)', url: 'https://www.cineprox.com/', c: '#1C2126' },
  { n: 'Royal Films', url: 'https://cinemasroyalfilms.com/', c: '#0B3D91' },
];
const PLATAFORMAS = [
  { n: 'Netflix', url: 'https://www.netflix.com/co/', c: '#E50914', t: 'Suscripción' }, { n: 'Prime Video', url: 'https://www.primevideo.com/', c: '#1A98FF', t: 'Suscripción' },
  { n: 'Disney+', url: 'https://www.disneyplus.com/es-419', c: '#0E47A1', t: 'Suscripción' }, { n: 'HBO Max', url: 'https://www.hbomax.com/co/es', c: '#002BE7', t: 'Suscripción' },
  { n: 'Apple TV', url: 'https://tv.apple.com/co', c: '#1C2126', t: 'Suscripción y alquiler' }, { n: 'Paramount+', url: 'https://www.paramountplus.com/co/', c: '#0064FF', t: 'Suscripción' },
  { n: 'MUBI', url: 'https://mubi.com/es/co', c: '#1C2126', t: 'Cine de autor' }, { n: 'Crunchyroll', url: 'https://www.crunchyroll.com/es', c: '#F47521', t: 'Anime' },
  { n: 'Claro video', url: 'https://www.clarovideo.com/colombia/homeuser', c: '#DA291C', t: 'Suscripción y alquiler' }, { n: 'ViX', url: 'https://vix.com/', c: '#FF5A00', t: 'Gratis con anuncios' },
  { n: 'Pluto TV', url: 'https://pluto.tv/latam', c: '#2C2C2C', t: 'Gratis con anuncios' }, { n: 'RTVC Play', url: 'https://www.rtvcplay.co/', c: '#00843D', t: 'Gratis · TV pública' },
  { n: 'Retina Latina', url: 'https://www.retinalatina.org/', c: '#C9472B', t: 'Gratis · cine latinoamericano' },
];
const ext = url => window.open(url, '_system', 'noopener');
const ini = n => n.replace(/\(.*\)/, '').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 3).toUpperCase();
const linkTile = (x, cls) => h('button', { class: cls, type: 'button', dataset: { url: x.url }, onclick: () => ext(x.url) }, h('span', { class: 'lt-ic', style: { background: x.c } }, ini(x.n)), h('b', null, x.n), x.t ? h('small', null, x.t) : null, h('span', { class: 'lt-go' }, icon('external', 14)));
function cinesBlock() {
  return h('section', { class: 'cin-sec', id: 'cin-cines' }, h('h4', { class: 'sec-t' }, 'Compra boletas en tu cine'), h('div', { class: 'lt-grid' }, CINES.map(x => linkTile(x, 'lt'))),
    h('p', { class: 'fine' }, 'Se abren las páginas oficiales de cada cadena para ver horarios y comprar. DUNA no vende boletas.'));
}
function plataformasBlock() {
  return h('section', { class: 'cin-sec', id: 'cin-plat' }, h('h4', { class: 'sec-t' }, 'Plataformas en Colombia'), h('div', { class: 'lt-grid' }, PLATAFORMAS.map(x => linkTile(x, 'lt'))));
}
const ATTR = h => h('p', { class: 'fine center cin-attr' }, h('a', { href: 'https://www.themoviedb.org/', target: '_blank', rel: 'noopener', class: 'tmdb-l' }, h('img', { src: 'icons/tmdb.svg', alt: 'TMDB', width: 110, height: 14 })), h('br'), 'Este producto usa la API de TMDB pero no está respaldado ni certificado por TMDB. Datos de dónde ver: ', h('a', { href: 'https://www.justwatch.com/co', target: '_blank', rel: 'noopener' }, 'JustWatch'), '.');
async function call(body) {
  const { data, error } = await sb.functions.invoke('descubrir', { body });
  if (error) { let m = 'No se pudo cargar ahora. Revisa tu conexión.'; try { m = (await error.context.json()).error || m; } catch {} throw new Error(m); }
  return data;
}
const fdate = f => f ? new Date(f + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const stars = r => r == null ? null : h('span', { class: 'cin-r', 'aria-label': `Calificación ${String(r).replace('.', ',')} de 10` }, '★ ' + String(r).replace('.', ','));
function posterCard(x, lista) {
  const open = () => openContent({ kind: 'peli', url: `https://www.themoviedb.org/${x.m}/${x.id}`, title: x.t, sub: [x.y, x.g.join(', ')].filter(Boolean).join(' · '), ...x, lista });
  return h('article', { class: 'cin-card', role: 'listitem', tabindex: 0, dataset: { id: x.id, m: x.m }, onclick: open, onkeydown: e => e.key === 'Enter' && open() },
    h('div', { class: 'cin-poster' }, x.p ? img(x.p) : h('span', { class: 'cin-nop' }, x.t), x.r ? stars(x.r) : null, x.m === 'tv' ? h('span', { class: 'cin-tag' }, 'Serie') : null),
    h('h3', null, x.t), h('small', null, lista === 'proximos' ? 'Estreno ' + fdate(x.f) : [x.y, x.g[0]].filter(Boolean).join(' · ')));
}
registerViewer('peli', (ctx, it) => {
  ctx.layer.classList.add('cin-layer');
  const box = h('div', { class: 'cin-det' }, h('div', { class: 'spinner' })); ctx.body.append(box);
  call({ type: 'cartelera-ficha', id: it.id, m: it.m }).then(d => {
    box.innerHTML = '';
    if (d.sinClave) return box.append(h('p', { class: 'muted center' }, 'La cartelera no está disponible ahora.'));
    const meta = [d.fCO ? 'Estreno en Colombia: ' + fdate(d.fCO) : d.f ? fdate(d.f) : '', d.rt ? (d.m === 'tv' ? d.rt + ' min por episodio' : `${Math.floor(d.rt / 60)} h ${d.rt % 60} min`) : '', d.temporadas ? d.temporadas + (d.temporadas > 1 ? ' temporadas' : ' temporada') : '', d.cert ? 'Clasificación ' + d.cert : ''].filter(Boolean);
    const tr = d.trailers?.[0];
    const trailer = tr ? h('button', { class: 'cin-trailer', id: 'cin-trailer', type: 'button', onclick: () => openContent({ kind: 'video', url: 'https://www.youtube.com/watch?v=' + tr.key, title: 'Tráiler · ' + d.t, sub: tr.lang }) },
      h('img', { src: `https://i.ytimg.com/vi/${tr.key}/hqdefault.jpg`, alt: '', loading: 'lazy' }), h('span', { class: 'vd-play' }, icon('play', 26)), h('b', null, 'Ver tráiler oficial'), h('small', null, tr.lang + ' · YouTube')) :
      h('p', { class: 'muted' }, 'Aún no hay un tráiler oficial que se pueda ver dentro de DUNA.');
    const enCines = it.lista === 'cines' || it.lista === 'proximos' || (d.fCO && Date.now() - Date.parse(d.fCO) < 75 * 864e5 && Date.parse(d.fCO) - Date.now() < 120 * 864e5);
    const donde = h('section', { class: 'cin-donde', id: 'cin-donde' }, h('h4', null, 'Dónde verla'));
    if (enCines) donde.append(h('p', { class: 'fine' }, it.lista === 'proximos' || Date.parse(d.fCO || d.f) > Date.now() ? 'Próximamente en cines de Colombia:' : 'En cines de Colombia:'), h('div', { class: 'lt-grid sm' }, CINES.map(x => linkTile(x, 'lt'))));
    if (d.donde?.length) {
      const groups = {}; for (const p of d.donde) (groups[p.tipo] ||= []).push(p);
      for (const [tipo, l] of Object.entries(groups)) donde.append(h('p', { class: 'fine' }, tipo), h('div', { class: 'cin-provs' }, l.map(p => h('button', { class: 'cin-prov', type: 'button', dataset: { prov: p.id }, onclick: () => ext(p.url || d.jw || d.tmdb) }, p.logo ? h('img', { src: p.logo, alt: '' }) : null, h('span', null, p.n)))));
    } else if (!enCines) donde.append(h('p', { class: 'muted' }, 'Por ahora no aparece en plataformas de Colombia.'));
    if (d.jw) donde.append(h('button', { class: 'btn ghost sm', onclick: () => ext(d.jw) }, 'Más opciones y precios (JustWatch)'));
    box.append(...[
      h('div', { class: 'cin-hero', style: d.b ? { backgroundImage: `url(${d.b})` } : {} }, d.p ? h('img', { class: 'cin-hp', src: d.p, alt: 'Póster de ' + d.t }) : null,
        h('div', { class: 'cin-ht' }, h('h2', null, d.t), d.to && d.to !== d.t ? h('small', null, d.to) : null, h('div', { class: 'cin-chips' }, d.r != null ? stars(d.r) : null, d.v ? h('small', null, d.v.toLocaleString('es-CO') + ' votos') : null))),
      h('p', { class: 'cin-meta' }, meta.join(' · ')), d.g?.length ? h('div', { class: 'cin-gen' }, d.g.map(g => h('span', null, g))) : null,
      trailer, tr ? h('p', { class: 'fine cin-ads' }, icon('info', 14), ' ' + adsLabel() + ' · tráiler oficial en YouTube') : null,
      d.tag ? h('p', { class: 'cin-tagline' }, d.tag) : null,
      h('h4', null, 'Sinopsis'), h('p', { class: 'cin-syn', id: 'cin-syn' }, d.s || 'Todavía no hay sinopsis en español.'),
      donde,
      d.dir?.length ? h('p', { class: 'fine' }, h('b', null, d.m === 'tv' ? 'Creación: ' : 'Dirección: '), d.dir.join(', ')) : null,
      d.cast?.length ? h('p', { class: 'fine' }, h('b', null, 'Reparto: '), d.cast.join(', ')) : null,
      ATTR(h)].filter(Boolean)); // append nativo escribiría «null»
  }).catch(e => { box.innerHTML = ''; box.append(h('p', { class: 'muted center' }, e.message)); });
});

// ===== Películas completas gratis (canales oficiales de YouTube) =====
const hm = m => m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : m + ' min';
const LANG = { es: 'Español', en: 'Inglés' };
function gratisCard(x) {
  const open = () => openContent({ kind: 'pelicompleta', url: 'https://www.youtube.com/watch?v=' + x.v, title: x.t, sub: x.cn, ...x });
  return h('article', { class: 'cin-card pg-card', role: 'listitem', tabindex: 0, dataset: { v: x.v }, onclick: open, onkeydown: e => e.key === 'Enter' && open() },
    h('div', { class: 'pg-thumb' }, img(x.i), h('span', { class: 'vd-play' }, icon('play', 20)), h('span', { class: 'pg-len' }, hm(x.min)), x.r ? stars(x.r) : null, x.lang === 'en' ? h('span', { class: 'cin-tag' }, 'Inglés') : null),
    h('h3', null, x.t), h('small', null, [x.y, x.g[0], x.cn].filter(Boolean).join(' · ')));
}
// Atribución de TMDB (solo cuando la ficha se completó con TMDB)
const PG_ATTR = () => h('p', { class: 'fine center cin-attr' }, h('a', { href: 'https://www.themoviedb.org/', target: '_blank', rel: 'noopener', class: 'tmdb-l' }, h('img', { src: 'icons/tmdb.svg', alt: 'TMDB', width: 110, height: 14 })), h('br'), 'Póster, sinopsis y nota: este producto usa la API de TMDB pero no está respaldado ni certificado por TMDB.');
const YT_ERR = { 2: 'El enlace del video no es válido.', 5: 'Este video no se puede reproducir aquí.', 100: 'El canal retiró este video o lo hizo privado.', 101: 'YouTube no permite ver este video aquí o en tu país.', 150: 'YouTube no permite ver este video aquí o en tu país.', 153: 'YouTube no permite ver este video aquí.' };
registerViewer('pelicompleta', (ctx, x) => {
  dispatchEvent(new Event('duna:media'));
  ctx.layer.classList.add('cin-layer', 'pg-layer');
  const yt = socialOf('https://www.youtube.com/watch?v=' + x.v);
  const ch = 'https://www.youtube.com/channel/' + x.c;
  // Reproductor oficial de YouTube (sin bloquear sus anuncios). Con la API del iframe se sabe si YouTube no deja verla aquí.
  let fr = null, tracker = null;
  const player = h('div', { class: 'rd-player soc-player pg-player', id: 'pg-player' });
  const onMsg = e => {
    if (!ctx.layer.isConnected) return removeEventListener('message', onMsg); // el visor ya se cerró
    if (!fr || e.source !== fr.contentWindow) return; let m; try { m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; }
    if (m?.event === 'onError') { player.dataset.err = m.info; player.append(h('div', { class: 'pg-err', id: 'pg-err' }, h('p', null, YT_ERR[m.info] || 'Este video no se puede reproducir ahora.'), h('button', { class: 'btn primary sm', onclick: () => ext('https://www.youtube.com/watch?v=' + x.v) }, 'Intentar en YouTube'))); }
    if (m?.event === 'onReady' || m?.event === 'initialDelivery') player.dataset.ready = '1';
  };
  addEventListener('message', onMsg);
  const contBox = h('div', { class: 'yt-cont' });
  const adsP = h('p', { class: 'fine cin-ads', id: 'pg-ads' }, icon('info', 14), ' ', h('span', null, ''));
  const setAds = base => { adsP.lastChild.textContent = (base ? ADS_BASE : adsLabel()) + ' · YouTube'; };
  // Reproductor oficial de YouTube (sin bloquear sus anuncios). Con la API del iframe se sabe si YouTube no deja verla aquí.
  const mountFrame = () => {
    player.innerHTML = ''; fr = h('iframe', { src: yt.embed, title: x.t, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin', sandbox: 'allow-scripts allow-same-origin allow-popups allow-presentation allow-popups-to-escape-sandbox allow-storage-access-by-user-activation' });
    player.append(fr); tracker = ytTrack(fr);
  };
  if (ytMode() === 'app') { player.append(ytPoster({ id: x.v, onHere: () => { setAds(true); mountFrame(); const b = ytContinueBtn(x.v, { get t() { return tracker?.t || 0; } }); if (b) contBox.append(b); } })); setAds(false); }
  else { mountFrame(); setAds(false); const b = ytContinueBtn(x.v, { get t() { return tracker?.t || 0; } }); if (b) contBox.append(b); }
  ctx.body.append(player,
    h('div', { class: 'cin-det pg-det' }, ...[
      adsP, contBox,
      h('p', { class: 'pg-src', id: 'pg-src' }, 'Publicada por ', h('a', { href: ch, target: '_blank', rel: 'noopener' }, x.cn), ` en YouTube · canal oficial de ${x.de}.`),
      h('h2', null, x.t), x.to && x.to !== x.t ? h('small', { class: 'muted' }, x.to) : null,
      h('p', { class: 'cin-meta' }, [x.y, hm(x.min), LANG[x.lang]].filter(Boolean).join(' · ')),
      x.r != null ? h('div', { class: 'cin-chips' }, stars(x.r), x.votos ? h('small', null, x.votos.toLocaleString('es-CO') + ' votos en TMDB') : null) : null,
      x.g?.length ? h('div', { class: 'cin-gen' }, x.g.map(g => h('span', null, g))) : null,
      h('h4', null, 'Sinopsis'), h('p', { class: 'cin-syn' }, x.s || 'El canal no publicó sinopsis.'),
      x.dir ? h('p', { class: 'fine' }, h('b', null, 'Dirección: '), x.dir) : null,
      h('button', { class: 'btn ghost sm', onclick: () => ext('https://www.youtube.com/watch?v=' + x.v) }, icon('external', 14), ' Abrir en YouTube'),
      x.tmdb ? PG_ATTR() : null].filter(Boolean)));
});
const gstate = { gen: '', canal: '', lang: 'es', orden: 'nuevas', q: '' }; // español primero; «Todos los idiomas» suma las de FilmRise y Popcornflix en inglés
async function renderGratis(body, filt) {
  body.append(loading());
  try {
    const r = await call({ type: 'pelis' });
    body.innerHTML = '';
    const grid = h('div', { class: 'cin-grid pg-grid', role: 'list', id: 'pg-grid' }), count = h('p', { class: 'fine', id: 'pg-count' });
    const draw = () => {
      const qq = gstate.q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      let l = r.items.filter(x => (!gstate.gen || x.g.includes(gstate.gen)) && (!gstate.canal || x.c === gstate.canal) && (!gstate.lang || x.lang === gstate.lang)
        && (!qq || (x.t + ' ' + (x.to || '')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(qq)));
      if (gstate.orden === 'nota') l = [...l].sort((a, b) => (b.r || 0) - (a.r || 0));
      grid.innerHTML = ''; count.textContent = l.length + (l.length === 1 ? ' película' : ' películas');
      if (!l.length) grid.append(empty('No hay películas con esos filtros.', 'film')); else batched(grid, l, gratisCard, 18);
    };
    const sel = (id, label, opts, key) => h('select', { id, 'aria-label': label, onchange: e => { gstate[key] = e.target.value; draw(); } }, opts.map(([v, t]) => h('option', { value: v, selected: v === gstate[key] }, t)));
    const gens = h('div', { class: 'chips cin-gens', role: 'group', 'aria-label': 'Géneros' }, [['', 'Todas'], ...r.generos.map(g => [g.n, g.n])].map(([v, n]) =>
      h('button', { class: 'chip' + (gstate.gen === v ? ' on' : ''), dataset: { gen: v }, onclick: e => { gstate.gen = v; gens.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === e.currentTarget)); draw(); } }, n)));
    filt.append(gens, h('div', { class: 'cin-sel' },
      sel('pg-canal', 'Canal', [['', 'Todos los canales'], ...r.canales.map(c => [c.id, c.n])], 'canal'),
      sel('pg-lang', 'Idioma', [['', 'Todos los idiomas'], ['es', 'En español'], ['en', 'En inglés']], 'lang'),
      sel('pg-orden', 'Orden', [['nuevas', 'Más recientes'], ['nota', 'Mejor calificadas']], 'orden')),
      h('div', { class: 'searchbar' }, icon('search', 18), h('input', { type: 'search', id: 'pg-q', placeholder: 'Buscar en películas gratis', 'aria-label': 'Buscar película', value: gstate.q, oninput: debounce(e => { gstate.q = e.target.value.trim(); draw(); }, 250) })));
    body.append(h('p', { class: 'fine pg-intro' }, 'Películas completas que sus distribuidores publican gratis en YouTube. DUNA revisa cada una: dura más de 60 minutos, se puede ver aquí y viene del canal oficial.'), count, grid,
      h('section', { class: 'cin-sec', id: 'pg-canales' }, h('h4', { class: 'sec-t' }, 'Canales oficiales'),
        h('div', { class: 'pg-chs' }, r.canales.map(c => h('button', { class: 'lt', type: 'button', onclick: () => ext('https://www.youtube.com/channel/' + c.id) }, h('span', { class: 'lt-ic', style: { background: '#C4302B' } }, ini(c.n)), h('b', null, c.n), h('small', null, c.de + ' · ' + c.k + ' películas'), h('span', { class: 'lt-go' }, icon('external', 14)))))),
      r.actualizado ? h('p', { class: 'fine center' }, 'Actualizado ' + new Date(r.actualizado).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })) : null,
      PG_ATTR());
    if (!r.items.length) { grid.append(empty(r.pendientes ? 'Estamos revisando las películas de los canales oficiales. Vuelve en un minuto.' : 'No hay películas ahora.', 'film')); count.textContent = ''; } else draw();
  } catch (e) { body.innerHTML = ''; body.append(empty(e.message, 'film'), h('button', { class: 'btn ghost sm center-b', onclick: () => { body.innerHTML = ''; filt.innerHTML = ''; renderGratis(body, filt); } }, 'Reintentar')); }
}

let state = { tab: 'cines', gen: 0, prov: 0, medio: 'peli', orden: 'popular' };
export async function renderCine(side, head) {
  await ensureCss();
  const tabs = h('div', { class: 'chips cin-tabs', role: 'tablist' }), filt = h('div', { class: 'cin-filt' }), body = h('div', { class: 'cin-body', id: 'cin-body' });
  side.append(head('Cine', []), tabs, filt, body);
  let probe = null; try { probe = await call({ type: 'cartelera', lista: 'cines' }); } catch {}
  const live = probe && !probe.sinClave;
  const TABS = live ? [['cines', 'En cines'], ['gratis', 'Películas completas gratis'], ['proximos', 'Próximos estrenos'], ['plataformas', 'En plataformas'], ['tendencias', 'Tendencias'], ['clasicos', 'Clásicos gratis']]
    : [['donde', 'Cines y plataformas'], ['gratis', 'Películas completas gratis'], ['clasicos', 'Clásicos gratis']];
  if (!TABS.some(t => t[0] === state.tab)) state.tab = TABS[0][0];
  const sel = (id, label, opts, val, on) => h('select', { id, 'aria-label': label, onchange: e => on(e.target.value) }, opts.map(([v, l]) => h('option', { value: v, selected: String(v) === String(val) }, l)));
  const show = async (t, keep) => {
    state.tab = t; tabs.querySelectorAll('.chip').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
    filt.innerHTML = ''; body.innerHTML = '';
    if (t === 'clasicos') return renderClasicos(body);
    if (t === 'gratis') return renderGratis(body, filt);
    if (t === 'donde') { body.append(cinesBlock(), plataformasBlock()); return; }
    body.append(loading());
    try {
      const b = { type: 'cartelera', lista: t, genero: state.gen || undefined, orden: state.orden };
      if (t === 'plataformas') Object.assign(b, { medio: state.medio, proveedor: state.prov || undefined });
      const r = (t === 'cines' && !state.gen && state.orden === 'popular' && probe && !keep) ? probe : await call(b);
      body.innerHTML = '';
      // Filtros
      filt.append(h('div', { class: 'chips cin-gens', role: 'group', 'aria-label': 'Géneros' }, [[0, 'Todos'], ...(r.generos || []).map(g => [g.id, g.n])].map(([id, n]) => h('button', { class: 'chip' + (+state.gen === +id ? ' on' : ''), dataset: { gen: id }, onclick: () => { state.gen = +id; show(t, true); } }, n))));
      const row = h('div', { class: 'cin-sel' });
      if (t === 'plataformas') row.append(sel('cin-medio', 'Tipo', [['peli', 'Películas'], ['serie', 'Series']], state.medio, v => { state.medio = v; state.gen = 0; show(t, true); }),
        sel('cin-prov', 'Plataforma', [[0, 'Todas las plataformas'], ...(r.proveedores || []).map(p => [p.id, p.n])], state.prov, v => { state.prov = +v; show(t, true); }));
      if (t !== 'proximos') row.append(sel('cin-orden', 'Orden', [['popular', 'Más populares'], ['nota', 'Mejor calificadas'], ['nuevas', 'Más nuevas']], state.orden, v => { state.orden = v; show(t, true); }));
      filt.append(row);
      if (!r.items?.length) body.append(empty('No hay títulos con esos filtros.', 'film'));
      else { const grid = h('div', { class: 'cin-grid', role: 'list' }); body.append(grid); batched(grid, r.items, x => posterCard(x, t), 18); }
      if (t === 'cines' || t === 'proximos') body.append(cinesBlock());
      if (t === 'plataformas') body.append(plataformasBlock());
      if (r.actualizado) body.append(h('p', { class: 'fine center' }, 'Actualizado ' + new Date(r.actualizado).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })));
      body.append(ATTR(h));
    } catch (e) { body.innerHTML = ''; body.append(empty(e.message, 'film'), h('button', { class: 'btn ghost sm center-b', onclick: () => show(t, true) }, 'Reintentar')); }
  };
  TABS.forEach(([id, l]) => tabs.append(h('button', { class: 'chip', role: 'tab', dataset: { tab: id }, onclick: () => show(id, true) }, l)));
  show(state.tab);
}
