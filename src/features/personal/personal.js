// Personalización: color de acento, fondo de chat con foto propia, dibujo a mano y stickers propios.
// Todo se guarda en este teléfono (localStorage); lo que se envía viaja como una imagen normal del chat.
import { h, icon, toast, sheet } from '../../shared/ui.js';
import { S, savePrefs, setPref } from '../../services/state.js';
import { ACCENTS, applyTheme } from '../../shared/theme.js';

// ===== Acento =====
export function accentRow() {
  const cur = () => S.prefs.accent || 'petroleo';
  const row = h('div', { class: 'acc-row', role: 'radiogroup', 'aria-label': 'Color de acento' });
  const draw = () => { row.innerHTML = ''; for (const [k, a] of Object.entries(ACCENTS)) row.append(h('button', { class: 'acc' + (cur() === k ? ' on' : ''), role: 'radio', 'aria-checked': String(cur() === k), title: a.label, dataset: { acc: k }, style: { '--c': a.c }, onclick: () => { S.prefs.accent = k; savePrefs(); applyTheme(); draw(); } }, h('i'), h('small', null, a.label))); };
  draw(); return row;
}

// ===== Fondo con foto =====
const wpKey = id => 'duna-wpimg:' + (id || 'def');
export const wallpaperPhoto = id => { try { return localStorage.getItem(wpKey(id)) || (id ? localStorage.getItem(wpKey(null)) : null); } catch { return null; } };
export function applyWallpaper(view, chatId, wp) {
  view.style.removeProperty('background-image');
  if (wp !== 'foto') return;
  const img = (chatId && localStorage.getItem(wpKey(chatId))) || localStorage.getItem(wpKey(null));
  if (!img) { view.className = view.className.replace('wp-foto', 'wp-arena'); return; }
  const dim = S.prefs.wpDim ?? 0.25;
  view.style.backgroundImage = `linear-gradient(rgba(0,0,0,${dim}),rgba(0,0,0,${dim})),url("${img}")`;
}
async function fileToDataUrl(f, max = 1280, q = 0.72) {
  const bmp = await createImageBitmap(f);
  const sc = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}
const pick = accept => new Promise(res => { const i = h('input', { type: 'file', accept, style: { display: 'none' } }); i.onchange = () => { res(i.files[0] || null); i.remove(); }; document.body.append(i); i.click(); });
/** Elige una foto del teléfono como fondo (de un chat o predeterminado). Devuelve true si quedó guardada. */
export async function photoWallpaper(c, file) {
  file ||= await pick('image/*'); if (!file) return false;
  let url; try { url = await fileToDataUrl(file); } catch { toast('No se pudo leer esa imagen'); return false; }
  for (let q = 0.72; ; q -= 0.15) {
    try { localStorage.setItem(wpKey(c?.id), url); break; }
    catch { if (q < 0.3) { toast('No hay espacio en el teléfono para este fondo'); return false; } url = await fileToDataUrl(file, 960, q); }
  }
  if (c) await setPref(c.id, { wallpaper: 'foto' }); else { S.prefs.wallpaper = 'foto'; savePrefs(); }
  const v = document.getElementById('conv'); if (v && (!c || S.current === c.id)) { v.className = 'conv wp-foto'; applyWallpaper(v, S.current, 'foto'); }
  toast('Fondo actualizado'); return true;
}
export function dimControl() {
  const r = h('input', { type: 'range', min: 0, max: 0.7, step: 0.05, value: S.prefs.wpDim ?? 0.25, 'aria-label': 'Oscurecer la foto de fondo',
    oninput: e => { S.prefs.wpDim = +e.target.value; savePrefs(); const v = document.getElementById('conv'); if (v?.classList.contains('wp-foto')) applyWallpaper(v, S.current, 'foto'); } });
  return h('label', { class: 'wp-dim' }, 'Oscurecer foto de fondo', r);
}

// ===== Stickers propios =====
const MY = 'duna-mystk';
export const myStickers = () => { try { return JSON.parse(localStorage.getItem(MY) || '[]'); } catch { return []; } };
function saveSticker(url) {
  let l = [url, ...myStickers().filter(x => x !== url)].slice(0, 30);
  while (l.length) { try { localStorage.setItem(MY, JSON.stringify(l)); return true; } catch { l = l.slice(0, -1); } }
  return false;
}
export function removeSticker(url) { localStorage.setItem(MY, JSON.stringify(myStickers().filter(x => x !== url))); }
const toFile = async (url, name) => { const b = await (await fetch(url)).blob(); return new File([b], name, { type: b.type }); };
export async function sendSticker(chatId, url, replyTo = null) {
  const { sendFile } = await import('../chats/composer.js');
  return sendFile(chatId, { src: 'sticker', kind: 'image', file: await toFile(url, 'sticker.webp') }, { replyTo });
}
/** Crea un sticker desde una foto: recorte redondo u ovalado, borde blanco y texto opcional. */
export async function stickerMaker(c, onDone) {
  const f = await pick('image/*'); if (!f) return;
  let bmp; try { bmp = await createImageBitmap(f); } catch { return toast('No se pudo leer esa imagen'); }
  const cv = h('canvas', { width: 512, height: 512, class: 'stk-cv' });
  const txt = h('input', { type: 'text', maxlength: 18, placeholder: 'Texto (opcional)', 'aria-label': 'Texto del sticker' });
  let shape = 'circle', zoom = 1;
  const draw = () => {
    const x = cv.getContext('2d'); x.clearRect(0, 0, 512, 512);
    x.save(); x.beginPath();
    if (shape === 'circle') x.arc(256, 256, 236, 0, Math.PI * 2); else x.roundRect(20, 20, 472, 472, 90);
    x.closePath(); x.lineWidth = 24; x.strokeStyle = '#fff'; x.stroke(); x.clip();
    const s = Math.max(472 / bmp.width, 472 / bmp.height) * zoom, w = bmp.width * s, hh = bmp.height * s;
    x.drawImage(bmp, 256 - w / 2, 256 - hh / 2, w, hh); x.restore();
    const t = txt.value.trim().toUpperCase();
    if (t) { x.font = '900 64px system-ui,sans-serif'; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 14; x.strokeStyle = '#1C2126'; x.strokeText(t, 256, 470, 470); x.fillStyle = '#fff'; x.fillText(t, 256, 470, 470); }
  };
  txt.oninput = draw; draw();
  const zr = h('input', { type: 'range', min: 1, max: 2.5, step: 0.05, value: 1, 'aria-label': 'Acercar', oninput: e => { zoom = +e.target.value; draw(); } });
  const sh = h('div', { class: 'seg' }, [['circle', 'Redondo'], ['round', 'Cuadrado']].map(([k, l]) => h('button', { class: 'chip' + (k === shape ? ' on' : ''), onclick: e => { shape = k; e.target.parentNode.querySelectorAll('.chip').forEach(b => b.classList.toggle('on', b === e.target)); draw(); } }, l)));
  let s;
  const done = async send => {
    const url = cv.toDataURL('image/webp', 0.85).startsWith('data:image/webp') ? cv.toDataURL('image/webp', 0.85) : cv.toDataURL('image/png');
    const small = await shrink(url, 256);
    if (!saveSticker(small)) toast('No hay espacio para guardar más stickers');
    s.close(); onDone?.(!!(send && c));
    if (send && c) sendSticker(c.id, small).catch(e => toast(e.message)); else toast('Sticker guardado en «Mis stickers»');
  };
  s = sheet('Crear sticker', h('div', { class: 'form stk-make' }, cv, sh, h('label', null, 'Acercar', zr), txt,
    h('div', { class: 'row-btns' }, h('button', { class: 'btn ghost', onclick: () => done(false) }, 'Guardar'), c ? h('button', { class: 'btn primary', id: 'stk-send', onclick: () => done(true) }, icon('send', 16), ' Guardar y enviar') : null),
    h('p', { class: 'fine' }, 'Tus stickers se guardan en este teléfono. Al enviarlos llegan como imagen con fondo transparente.')));
}
async function shrink(url, size) {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').drawImage(img, 0, 0, size, size);
  const w = c.toDataURL('image/webp', 0.8); return w.startsWith('data:image/webp') ? w : c.toDataURL('image/png');
}

// ===== Dibujo =====
const COLORS = ['#1C2126', '#FFFFFF', '#E5484D', '#F2A93B', '#FFD60A', '#22C55E', '#0E7C73', '#1F6FB2', '#B83266', '#7B4A2D'];
export function drawSheet(c, { asSticker = false, onDone } = {}) {
  const W = 720, H = asSticker ? 720 : 960;
  const cv = h('canvas', { width: W, height: H, class: 'draw-cv' + (asSticker ? ' sq' : ''), 'aria-label': 'Lienzo de dibujo' });
  const x = cv.getContext('2d'); x.lineCap = x.lineJoin = 'round';
  let color = COLORS[0], size = 10, erase = false, bg = asSticker ? null : '#FFFFFF';
  const hist = [];
  const paintBg = () => { x.clearRect(0, 0, W, H); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, W, H); } };
  paintBg();
  let last = null, dirty = false;
  const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); hist.push(x.getImageData(0, 0, W, H)); if (hist.length > 25) hist.shift(); last = pt(e); dot(last); });
  cv.addEventListener('pointermove', e => { if (!last) return; const p = pt(e); line(last, p); last = p; });
  const end = () => { last = null; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  const stroke = () => { x.globalCompositeOperation = erase && !bg ? 'destination-out' : 'source-over'; x.strokeStyle = x.fillStyle = erase ? (bg || '#000') : color; x.lineWidth = erase ? size * 2.5 : size; };
  const dot = p => { stroke(); x.beginPath(); x.arc(p[0], p[1], x.lineWidth / 2, 0, Math.PI * 2); x.fill(); dirty = true; };
  const line = (a, b) => { stroke(); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); dirty = true; };
  const pal = h('div', { class: 'draw-pal' }, COLORS.map(col => h('button', { class: 'draw-c' + (col === color ? ' on' : ''), style: { background: col }, 'aria-label': 'Color ' + col, onclick: e => { color = col; erase = false; pal.querySelectorAll('.draw-c').forEach(b => b.classList.toggle('on', b === e.currentTarget)); er.classList.remove('on'); } })));
  const sz = h('div', { class: 'seg' }, [[5, 'Fino'], [10, 'Medio'], [22, 'Grueso']].map(([v, l]) => h('button', { class: 'chip' + (v === size ? ' on' : ''), onclick: e => { size = v; sz.querySelectorAll('.chip').forEach(b => b.classList.toggle('on', b === e.currentTarget)); } }, l)));
  const er = h('button', { class: 'chip', onclick: () => { erase = !erase; er.classList.toggle('on', erase); } }, 'Borrador');
  const tools = h('div', { class: 'draw-tools' }, sz, er,
    h('button', { class: 'chip', 'aria-label': 'Deshacer', onclick: () => { const d = hist.pop(); if (d) x.putImageData(d, 0, 0); } }, '↶ Deshacer'),
    h('button', { class: 'chip', onclick: () => { hist.push(x.getImageData(0, 0, W, H)); paintBg(); } }, 'Limpiar'),
    !asSticker ? h('button', { class: 'chip', onclick: async () => { const f = await pick('image/*'); if (!f) return; const b = await createImageBitmap(f); hist.push(x.getImageData(0, 0, W, H)); const s = Math.max(W / b.width, H / b.height); x.globalCompositeOperation = 'source-over'; x.drawImage(b, (W - b.width * s) / 2, (H - b.height * s) / 2, b.width * s, b.height * s); dirty = true; } }, '🖼️ Sobre una foto') : null);
  let s;
  const send = async () => {
    if (!dirty) return toast('Dibuja algo primero');
    if (asSticker) { const url = await shrink(cv.toDataURL('image/png'), 256); saveSticker(url); s.close(); onDone?.(!!c); if (c) sendSticker(c.id, url).catch(e => toast(e.message)); return; }
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    s.close(); const { attachFiles } = await import('../chats/composer.js');
    attachFiles([new File([blob], 'dibujo.png', { type: 'image/png' })], 'image', 'dibujo');
  };
  s = sheet(asSticker ? 'Dibujar un sticker' : 'Dibujo', h('div', { class: 'form draw' }, cv, pal, tools,
    h('button', { class: 'btn primary', id: 'draw-send', onclick: send }, icon('send', 16), asSticker ? ' Guardar y enviar sticker' : ' Continuar')), { wide: true });
}
