// Sugerencias de imágenes para la foto de perfil, el fondo del chat y el banner del perfil.
// Todas se DIBUJAN en el teléfono (SVG propio generado con semillas): sin descargas, sin anuncios, sin derechos de terceros ni atribución,
// y compatibles con la política de seguridad de contenido (solo data: URI). Se convierten a imagen (JPEG/WebP) al elegirlas.
import { h, icon, sheet, toast } from '../../shared/ui.js';
import { S } from '../../services/state.js';

const rnd = seed => { let s = (seed * 2654435761) >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; };
const f = n => Math.round(n * 10) / 10;
export const SIZE = { avatar: [512, 512], wallpaper: [720, 1280], banner: [1200, 400] };
const grad = (id, c1, c2, a = 'x1="0" y1="0" x2="0" y2="1"') => `<linearGradient id="${id}" ${a}><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>`;
const svg = (w, hh, body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${hh}" width="${w}" height="${hh}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${body}</svg>`;
// Paletas: [cielo arriba, cielo abajo, sol/luna, capa 1…capa 4]
const PAL = {
  atardecer: ['#2b1b4d', '#ff8a5c', '#ffd27a', '#6d3b6e', '#4a2a5e', '#2f1d4a', '#1b1135'],
  amanecer: ['#7fc8f8', '#ffe9c7', '#fff4d6', '#9ad1c1', '#6fb3a5', '#4a9488', '#2f6f6a'],
  paramo: ['#b8d4d9', '#eef5f0', '#ffffff', '#8fb3a8', '#6b9a88', '#4a7d6b', '#2f5b4d'],
  noche: ['#050b24', '#1d2a5a', '#f5f1d0', '#18264f', '#111c3f', '#0b1330', '#060a1d'],
  cafetal: ['#cfe7c9', '#f6f0d0', '#fff6c8', '#8fbf6f', '#5f9b50', '#3f7a3c', '#2a5a2e'],
  caribe: ['#5ad1e6', '#e9fbff', '#fff1a8', '#2bb3c9', '#1693b0', '#0c7494', '#085577'],
  selva: ['#bfe8c4', '#f0ffe8', '#fff5b0', '#5fb06a', '#3f9157', '#2b7248', '#1a523a'],
  rosa: ['#ffc2d4', '#fff0f4', '#fffbe0', '#f59ab8', '#e07aa0', '#c45c88', '#9b3f6c'],
};
function montanas(seed, w, hh, pal) {
  const r = rnd(seed), P = PAL[pal]; let b = '';
  b += `<rect width="${w}" height="${hh}" fill="url(#g)"/><circle cx="${f(w * (0.2 + r() * 0.6))}" cy="${f(hh * (0.2 + r() * 0.15))}" r="${f(Math.min(w, hh) * (0.08 + r() * 0.05))}" fill="${P[2]}" opacity=".92"/>`;
  for (let k = 0; k < 4; k++) {
    const base = hh * (0.5 + k * 0.12), amp = hh * (0.16 - k * 0.025), n = 6 + k * 2; let d = `M0 ${hh}L0 ${f(base)}`;
    for (let i = 0; i <= n; i++) d += `L${f((w * i) / n)} ${f(base - amp * (0.2 + r() * 0.8))}`;
    b += `<path d="${d}L${w} ${hh}Z" fill="${P[3 + k]}" opacity="${f(0.75 + k * 0.08)}"/>`;
  }
  return svg(w, hh, b, grad('g', P[0], P[1]));
}
function mar(seed, w, hh, pal) {
  const r = rnd(seed), P = PAL[pal], hz = hh * (0.5 + r() * 0.1);
  let b = `<rect width="${w}" height="${hh}" fill="url(#g)"/><circle cx="${f(w * (0.25 + r() * 0.5))}" cy="${f(hz - hh * 0.07)}" r="${f(Math.min(w, hh) * 0.1)}" fill="${P[2]}"/><rect y="${f(hz)}" width="${w}" height="${f(hh - hz)}" fill="${P[3]}"/>`;
  for (let k = 0; k < 5; k++) { const y = hz + (hh - hz) * (k / 5) + 8, a = 6 + k * 4; let d = `M0 ${f(y)}`; for (let x = 0; x <= w; x += w / 8) d += `Q${f(x + w / 16)} ${f(y - a * (k % 2 ? 1 : -1))} ${f(x + w / 8)} ${f(y)}`; b += `<path d="${d}V${hh}H0Z" fill="${P[4 + (k % 3)]}" opacity=".55"/>`; }
  return svg(w, hh, b, grad('g', P[0], P[1]));
}
function colinas(seed, w, hh, pal) { // cafetales: lomas con surcos
  const r = rnd(seed), P = PAL[pal]; let b = `<rect width="${w}" height="${hh}" fill="url(#g)"/><circle cx="${f(w * 0.75)}" cy="${f(hh * 0.22)}" r="${f(Math.min(w, hh) * 0.09)}" fill="${P[2]}"/>`;
  for (let k = 0; k < 4; k++) { const y = hh * (0.45 + k * 0.14), a = hh * 0.1; const d = `M0 ${hh}V${f(y)}C${f(w * 0.25)} ${f(y - a * (0.5 + r()))} ${f(w * 0.55)} ${f(y + a * r())} ${w} ${f(y - a * r())}V${hh}Z`; b += `<path d="${d}" fill="${P[3 + k]}"/>`;
    for (let i = 1; i < 6; i++) b += `<path d="M${f(w * i / 6)} ${hh}C${f(w * i / 6 + 20)} ${f(y + 20)} ${f(w * i / 6 - 10)} ${f(y + 10)} ${f(w * i / 6 + 8)} ${f(y + a * 0.6)}" stroke="#fff" stroke-opacity=".12" stroke-width="3" fill="none"/>`; }
  return svg(w, hh, b, grad('g', P[0], P[1]));
}
function noche(seed, w, hh, pal = 'noche') {
  const r = rnd(seed), P = PAL[pal]; let b = `<rect width="${w}" height="${hh}" fill="url(#g)"/>`;
  for (let i = 0; i < 70; i++) b += `<circle cx="${f(r() * w)}" cy="${f(r() * hh * 0.7)}" r="${f(0.8 + r() * 2.2)}" fill="#fff" opacity="${f(0.35 + r() * 0.65)}"/>`;
  b += `<circle cx="${f(w * (0.2 + r() * 0.6))}" cy="${f(hh * 0.25)}" r="${f(Math.min(w, hh) * 0.08)}" fill="${P[2]}"/>`;
  for (let k = 0; k < 3; k++) { const base = hh * (0.72 + k * 0.08); let d = `M0 ${hh}L0 ${f(base)}`; for (let i = 0; i <= 7; i++) d += `L${f(w * i / 7)} ${f(base - hh * 0.07 * r())}`; b += `<path d="${d}L${w} ${hh}Z" fill="${P[3 + k]}"/>`; }
  return svg(w, hh, b, grad('g', P[0], P[1]));
}
function blobs(seed, w, hh, pal) {
  const r = rnd(seed), cols = BL[pal]; let b = `<rect width="${w}" height="${hh}" fill="${cols[0]}"/>`;
  for (let i = 0; i < 6; i++) b += `<circle cx="${f(r() * w)}" cy="${f(r() * hh)}" r="${f(Math.min(w, hh) * (0.25 + r() * 0.35))}" fill="${cols[1 + (i % (cols.length - 1))]}" opacity=".75"/>`;
  return svg(w, hh, `<g filter="url(#b)">${b}</g>`, `<filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${f(Math.min(w, hh) * 0.09)}"/></filter>`);
}
const BL = { petroleo: ['#0f4c5c', '#1fa3a3', '#ffd166', '#2b7a78', '#ef476f'], aurora: ['#0b1d3a', '#3ddc97', '#6c5ce7', '#00b4d8', '#ff7aa2'], fuego: ['#3b0d0c', '#ff6b35', '#ffd23f', '#d62839', '#ff9f1c'], pastel: ['#fdf0f5', '#ffc8dd', '#bde0fe', '#cdb4db', '#ffe5a5'], oceano: ['#03045e', '#0077b6', '#00b4d8', '#90e0ef', '#48cae4'], bosque: ['#10281c', '#2d6a4f', '#74c69d', '#b7e4c7', '#ffd166'] };
function patron(seed, w, hh, kind) {
  const r = rnd(seed), cols = BL[Object.keys(BL)[seed % 6]], s = Math.min(w, hh) / 8; let t = '';
  if (kind === 'rombos') t = `<rect width="${s}" height="${s}" fill="${cols[0]}"/><path d="M${s / 2} 4L${s - 4} ${s / 2}L${s / 2} ${s - 4}L4 ${s / 2}Z" fill="${cols[1]}" opacity=".7"/>`;
  else if (kind === 'puntos') t = `<rect width="${s}" height="${s}" fill="${cols[0]}"/><circle cx="${s / 2}" cy="${s / 2}" r="${f(s * 0.18)}" fill="${cols[2]}" opacity=".8"/><circle cx="0" cy="0" r="${f(s * 0.1)}" fill="${cols[3]}"/><circle cx="${s}" cy="${s}" r="${f(s * 0.1)}" fill="${cols[3]}"/>`;
  else if (kind === 'olas') t = `<rect width="${s}" height="${s}" fill="${cols[0]}"/><path d="M0 ${s * 0.5}Q${s * 0.25} ${s * 0.15} ${s * 0.5} ${s * 0.5}T${s} ${s * 0.5}" stroke="${cols[2]}" stroke-width="${f(s * 0.08)}" fill="none" opacity=".8"/>`;
  else t = `<rect width="${s}" height="${s}" fill="${cols[0]}"/><path d="M0 ${s}L${s} 0" stroke="${cols[1]}" stroke-width="${f(s * 0.18)}" opacity=".6"/><path d="M0 0L${s} ${s}" stroke="${cols[3]}" stroke-width="${f(s * 0.05)}" opacity=".7"/>`;
  return svg(w, hh, `<rect width="${w}" height="${hh}" fill="url(#p)"/>`, `<pattern id="p" width="${s}" height="${s}" patternUnits="userSpaceOnUse" patternTransform="rotate(${Math.round(r() * 20)})">${t}</pattern>`);
}
function degradado(seed, w, hh, pal) { const c = BL[pal]; return svg(w, hh, `<rect width="${w}" height="${hh}" fill="url(#g)"/>`, `<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[1]}"/><stop offset=".5" stop-color="${c[2]}" stop-opacity=".8"/><stop offset="1" stop-color="${c[0]}"/></linearGradient>`); }
function colombia(seed, w, hh) { // franjas curvas amarillo-azul-rojo (inspiradas en la bandera, abstractas)
  const r = rnd(seed); const y1 = hh * (0.45 + r() * 0.05), y2 = hh * (0.72 + r() * 0.04); const wv = k => `C${f(w * .3)} ${f(k - hh * .08)} ${f(w * .7)} ${f(k + hh * .08)} ${w} ${f(k)}`;
  return svg(w, hh, `<rect width="${w}" height="${hh}" fill="#fcd116"/><path d="M0 ${f(y1)}${wv(y1)}V${hh}H0Z" fill="#003893"/><path d="M0 ${f(y2)}${wv(y2)}V${hh}H0Z" fill="#ce1126"/>`);
}
function emoji(seed, w, hh, ch) { const c = BL[Object.keys(BL)[seed % 6]]; const s = Math.min(w, hh);
  return svg(w, hh, `<rect width="${w}" height="${hh}" fill="url(#g)"/><text x="${w / 2}" y="${f(hh / 2 + s * 0.16)}" font-size="${f(s * 0.52)}" text-anchor="middle" font-family="'Noto Color Emoji','Apple Color Emoji','Segoe UI Emoji',sans-serif">${ch}</text>`, grad('g', c[1], c[0], 'x1="0" y1="0" x2="1" y2="1"')); }

const LAND = [['atardecer', 1], ['amanecer', 2], ['paramo', 3], ['noche', 4], ['rosa', 5]];
/** Categorías por uso: { id, label, make(w,h)[] } */
export const CATS = {
  wallpaper: [
    { id: 'paisajes', label: '🏔 Paisajes', items: [...LAND.map(([p, s]) => ['montanas', s, p]), ['mar', 7, 'caribe'], ['mar', 8, 'atardecer']] },
    { id: 'colombia', label: '🇨🇴 Colombia', items: [['colinas', 3, 'cafetal'], ['colinas', 9, 'selva'], ['mar', 4, 'caribe'], ['montanas', 12, 'paramo'], ['colombia', 5], ['colombia', 11], ['noche', 6, 'noche']] },
    { id: 'abstracto', label: '🎨 Abstracto', items: ['petroleo', 'aurora', 'fuego', 'pastel', 'oceano', 'bosque'].flatMap((p, i) => [['blobs', i + 2, p]]) },
    { id: 'patrones', label: '🔷 Patrones', items: [['patron', 1, 'rombos'], ['patron', 2, 'puntos'], ['patron', 3, 'olas'], ['patron', 4, 'cruz'], ['patron', 5, 'rombos'], ['patron', 8, 'olas']] },
    { id: 'noche', label: '🌌 Noche', items: [['noche', 1], ['noche', 2], ['noche', 3], ['noche', 9], ['degradado', 1, 'aurora'], ['degradado', 2, 'oceano']] },
    { id: 'suave', label: '🌸 Suaves', items: ['pastel', 'petroleo', 'bosque', 'oceano'].map((p, i) => ['degradado', i, p]) },
  ],
  banner: [
    { id: 'paisajes', label: '🏔 Paisajes', items: [...LAND.map(([p, s]) => ['montanas', s + 20, p]), ['mar', 27, 'caribe']] },
    { id: 'colombia', label: '🇨🇴 Colombia', items: [['colinas', 23, 'cafetal'], ['colinas', 29, 'selva'], ['mar', 24, 'caribe'], ['colombia', 25], ['montanas', 32, 'paramo']] },
    { id: 'abstracto', label: '🎨 Abstracto', items: ['petroleo', 'aurora', 'fuego', 'pastel', 'oceano', 'bosque'].map((p, i) => ['blobs', i + 22, p]) },
    { id: 'patrones', label: '🔷 Patrones', items: [['patron', 21, 'rombos'], ['patron', 22, 'puntos'], ['patron', 23, 'olas'], ['patron', 24, 'cruz']] },
    { id: 'noche', label: '🌌 Noche', items: [['noche', 21], ['noche', 22], ['degradado', 21, 'aurora']] },
  ],
  avatar: [
    { id: 'animales', label: '🐾 Animales', items: ['🦜', '🐆', '🦋', '🐬', '🦥', '🐢', '🦊', '🐼'].map((e, i) => ['emoji', i + 1, e]) },
    { id: 'diversion', label: '😎 Diversión', items: ['😎', '🤩', '🥳', '😺', '🤖', '👻', '🦄', '🔥'].map((e, i) => ['emoji', i + 3, e]) },
    { id: 'colombia', label: '🇨🇴 Colombia', items: ['☕', '🌴', '🌺', '⚽', '🎶', '🏔️', '🌶️', '🌽'].map((e, i) => ['emoji', i + 5, e]) },
    { id: 'abstracto', label: '🎨 Abstracto', items: ['petroleo', 'aurora', 'fuego', 'pastel', 'oceano', 'bosque'].map((p, i) => ['blobs', i + 40, p]) },
  ],
};
const GEN = { montanas, mar, colinas, noche, blobs, patron, degradado, colombia, emoji };
export const draw = (item, purpose) => { const [w, hh] = SIZE[purpose]; const [k, seed, arg] = item; return GEN[k](seed, w, hh, arg); };
const uri = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
/** Convierte la sugerencia elegida en un Blob (JPEG para fondo y banner, WebP para foto de perfil). */
export async function rasterize(item, purpose, scale = purpose === 'wallpaper' ? 0.75 : 1) {
  const [w, hh] = SIZE[purpose]; const W = Math.round(w * scale), H = Math.round(hh * scale);
  const img = new Image(); img.src = uri(draw(item, purpose)); await img.decode();
  const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(img, 0, 0, W, H);
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('No se pudo crear la imagen')), purpose === 'avatar' ? 'image/webp' : 'image/jpeg', 0.86));
}
// Banner del perfil: se guarda en este teléfono
export const bannerGet = () => { try { return localStorage.getItem('duna-banner:' + (S.user?.id || '')) || null; } catch { return null; } };
export const bannerSet = url => { try { url ? localStorage.setItem('duna-banner:' + S.user.id, url) : localStorage.removeItem('duna-banner:' + S.user.id); return true; } catch { return false; } };
const blobUrl = b => new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
export const blobToDataUrl = blobUrl;

/** Galería de sugerencias. onPick(blob, item) debe guardar la imagen; si devuelve true se cierra. */
export function suggestionsSheet(purpose, { title, onPick, hint = '' }) {
  const cats = CATS[purpose]; let cur = cats[0].id, s; const grid = h('div', { class: 'gal-grid gal-' + purpose, role: 'list' });
  const chips = h('div', { class: 'gal-chips', role: 'tablist' });
  const paint = () => {
    chips.innerHTML = ''; for (const c of cats) chips.append(h('button', { class: 'gal-chip' + (c.id === cur ? ' on' : ''), role: 'tab', 'aria-selected': String(c.id === cur), dataset: { cat: c.id }, onclick: () => { cur = c.id; paint(); } }, c.label));
    grid.innerHTML = ''; const cat = cats.find(c => c.id === cur);
    cat.items.forEach((it, i) => grid.append(h('button', { class: 'gal-item', role: 'listitem', dataset: { i }, 'aria-label': 'Usar esta imagen', onclick: async e => {
      const b = e.currentTarget; b.disabled = true; b.classList.add('busy');
      try { const blob = await rasterize(it, purpose); if (await onPick(blob, it)) s.close(); } catch (er) { toast('No se pudo usar la imagen: ' + (er.message || er)); } finally { b.disabled = false; b.classList.remove('busy'); }
    } }, h('img', { src: uri(draw(it, purpose)), alt: '', loading: 'lazy', decoding: 'async' }))));
  };
  paint();
  s = sheet(title, h('div', { class: 'gal' }, chips, grid, h('p', { class: 'fine' }, hint || 'Imágenes creadas por DUNA, gratis y sin derechos de autor. Toca una para usarla.')));
  return s;
}
