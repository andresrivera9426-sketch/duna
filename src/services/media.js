import { sb, SB_URL, SB_KEY } from './sb.js';
import { S, keyFor, isE2E } from './state.js';
import { encBytes, decBytes } from './crypto.js';

export const LIMITS = { image: 16 * 1048576, video: 16 * 1048576, audio: 16 * 1048576, document: 16 * 1048576, gif: 4 * 1048576, story: 10 * 1048576 };

async function bitmap(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { const url = URL.createObjectURL(file); const img = new Image(); img.src = url; await img.decode(); URL.revokeObjectURL(url); return img; }
}
function canvasBlob(c, type, q) { return new Promise(r => c.toBlob(r, type, q)); }
// Comprime fotos a WebP (máx. 1600 px, calidad 0.72) y genera miniatura borrosa muy liviana
export async function compressImage(file, max = 1600, q = 0.72) {
  const bmp = await bitmap(file);
  const w0 = bmp.width, h0 = bmp.height, sc = Math.min(1, max / Math.max(w0, h0));
  const w = Math.round(w0 * sc), h = Math.round(h0 * sc);
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(bmp, 0, 0, w, h);
  let blob = await canvasBlob(c, 'image/webp', q);
  if (!blob || blob.type !== 'image/webp') blob = await canvasBlob(c, 'image/jpeg', q);
  if (blob.size > file.size && /image\/(jpeg|webp)/.test(file.type) && sc === 1) blob = file;
  return { blob, w, h, thumb: tinyThumb(c), pv: await previewBlob(c) };
}
// Vista previa para la burbuja del chat (máx. 480 px, ~15-30 KB): la foto completa solo se baja al abrir el visor
export async function previewBlob(src, max = 480, q = 0.6) {
  const w0 = src.width || src.videoWidth, h0 = src.height || src.videoHeight, sc = Math.min(1, max / Math.max(w0, h0));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w0 * sc)); c.height = Math.max(1, Math.round(h0 * sc)); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  let b = await canvasBlob(c, 'image/webp', q); if (!b || b.type !== 'image/webp') b = await canvasBlob(c, 'image/jpeg', q);
  return b;
}
export function tinyThumb(src) {
  const t = document.createElement('canvas'), w = src.width || src.videoWidth, h = src.height || src.videoHeight, s = 24 / Math.max(w, h);
  t.width = Math.max(1, Math.round(w * s)); t.height = Math.max(1, Math.round(h * s));
  t.getContext('2d').drawImage(src, 0, 0, t.width, t.height);
  return t.toDataURL('image/jpeg', 0.5);
}
// Datos del video para la burbuja. Nunca falla ni bloquea el envío: si el WebView no puede decodificar el video
// (p. ej. HEVC/H.265 sin decodificador) o tarda, se envía sin miniatura y la burbuja muestra un póster genérico.
export function videoInfo(file, ms = 8000) {
  return new Promise(res => {
    let fin = false; const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.playsInline = true;
    const url = URL.createObjectURL(file);
    const done = (x) => { if (fin) return; fin = true; clearTimeout(t); try { v.removeAttribute('src'); v.load(); } catch {} URL.revokeObjectURL(url); res(x); };
    const meta = () => ({ w: v.videoWidth || 0, h: v.videoHeight || 0, dur: isFinite(v.duration) ? v.duration : 0, decodable: !!v.videoWidth });
    v.onloadeddata = () => { try { v.currentTime = Math.min(0.5, (v.duration || 1) / 3); } catch { done(meta()); } };
    v.onseeked = async () => {
      try {
        if (!v.videoWidth) return done(meta());
        const c = document.createElement('canvas'), s = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight));
        c.width = Math.max(1, v.videoWidth * s); c.height = Math.max(1, v.videoHeight * s); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        const pv = await Promise.race([previewBlob(c), new Promise(r => setTimeout(() => r(null), 3000))]).catch(() => null);
        done({ ...meta(), thumb: tinyThumb(c), poster: c.toDataURL('image/jpeg', 0.6), pv });
      } catch { done(meta()); }
    };
    v.onerror = () => done(meta());
    const t = setTimeout(() => done(meta()), ms);
    v.src = url;
  });
}
/** Comprime un video en el teléfono (sin servidor) para que quepa en el límite: lo reproduce en silencio a 720p
 *  y lo vuelve a grabar con MediaRecorder al bitrate necesario. Tarda lo que dura el video. onprogress(0..1). */
export async function compressVideo(file, { maxBytes = LIMITS.video * 0.92, maxSide = 720, onprogress, signal } = {}) {
  if (typeof MediaRecorder === 'undefined') throw new Error('Este teléfono no puede comprimir videos');
  const url = URL.createObjectURL(file);
  const v = document.createElement('video'); v.src = url; v.playsInline = true; v.preload = 'auto';
  try {
    await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('No se pudo leer el video (formato no compatible, p. ej. HEVC)')); setTimeout(() => rej(new Error('El video no carga')), 15000); });
    const dur = v.duration; if (!isFinite(dur) || dur <= 0 || !v.videoWidth) throw new Error('No se pudo leer el video (formato no compatible, p. ej. HEVC)');
    const s = Math.min(1, maxSide / Math.min(v.videoWidth, v.videoHeight));
    const W = Math.round(v.videoWidth * s / 2) * 2, H = Math.round(v.videoHeight * s / 2) * 2;
    const total = Math.floor(maxBytes * 8 / dur); const aBps = 64000; const vBps = Math.max(250000, Math.min(2500000, total - aBps));
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const stream = c.captureStream(30);
    let ac = null; try { ac = new AudioContext(); const src = ac.createMediaElementSource(v); const dst = ac.createMediaStreamDestination(); src.connect(dst); dst.stream.getAudioTracks().forEach(t => stream.addTrack(t)); await ac.resume(); } catch { ac = null; v.muted = true; }
    const types = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const mime = types.find(t => MediaRecorder.isTypeSupported(t)); if (!mime) throw new Error('Este teléfono no puede comprimir videos');
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: vBps, audioBitsPerSecond: aBps });
    const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const stopped = new Promise(r => { rec.onstop = r; });
    let raf = 0; const draw = () => { g.drawImage(v, 0, 0, W, H); onprogress?.(Math.min(0.99, v.currentTime / dur)); raf = v.requestVideoFrameCallback ? v.requestVideoFrameCallback(draw) : requestAnimationFrame(draw); };
    const abort = () => { try { v.pause(); rec.state !== 'inactive' && rec.stop(); } catch {} };
    signal?.addEventListener('abort', abort, { once: true });
    v.currentTime = 0; await v.play(); rec.start(1000); draw();
    await new Promise(r => { v.onended = r; signal?.addEventListener('abort', r, { once: true }); });
    rec.stop(); await stopped; v.cancelVideoFrameCallback?.(raf); cancelAnimationFrame(raf); ac?.close().catch(() => {});
    if (signal?.aborted) throw Object.assign(new Error('Cancelado'), { name: 'AbortError' });
    const type = mime.split(';')[0]; const out = new Blob(chunks, { type });
    if (!out.size) throw new Error('La compresión no produjo video');
    if (out.size > LIMITS.video) throw new Error(`Aun comprimido pesa ${(out.size / 1048576).toFixed(1)} MB (máx. 16 MB): recórtalo o envíalo como documento`);
    onprogress?.(1);
    return new File([out], file.name.replace(/\.[^.]+$/, '') + (type === 'video/mp4' ? '.mp4' : '.webm'), { type });
  } finally { URL.revokeObjectURL(url); try { v.pause(); v.removeAttribute('src'); v.load(); } catch {} }
}
export function audioDuration(file) {
  return new Promise(res => { const a = new Audio(); const u = URL.createObjectURL(file); a.src = u; a.onloadedmetadata = () => { res(isFinite(a.duration) ? a.duration : 0); URL.revokeObjectURL(u); }; a.onerror = () => res(0); });
}
const ext = (type, name) => (name && name.includes('.') ? name.split('.').pop().slice(0, 8) : ({ 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3' }[type?.split(';')[0]] || 'bin')).toLowerCase().replace(/[^a-z0-9]/g, '');

// Sube un archivo al chat; si el chat es 1:1 se cifra antes de salir del dispositivo
export async function uploadToChat(chatId, blob, name) {
  const chat = S.chats.get(chatId);
  let body = blob, contentType = blob.type || 'application/octet-stream';
  if (isE2E(chat)) {
    const key = await keyFor(chatId); if (!key) throw new Error('Sin clave de cifrado');
    body = new Blob([await encBytes(key, await blob.arrayBuffer())], { type: 'application/octet-stream' }); contentType = 'application/octet-stream';
  }
  const path = `${chatId}/${S.user.id}/${crypto.randomUUID()}.${isE2E(chat) ? 'enc' : ext(blob.type, name)}`;
  const { error } = await sb.storage.from('media').upload(path, body, { contentType, upsert: false, cacheControl: '31536000' });
  if (error) throw new Error(error.message.includes('exceeded') || error.message.includes('size') ? 'El archivo supera el límite permitido' : error.message);
  return { path, size: blob.size, mime: (blob.type || 'application/octet-stream').split(';')[0] };
}
// ===== Subida con progreso, cancelación y reintento (XHR directo a Storage; el cifrado E2E va antes) =====
export async function uploadXHR(chatId, blob, name, { onprogress, signal } = {}) {
  const chat = S.chats.get(chatId), e2e = isE2E(chat);
  let body = blob, contentType = blob.type || 'application/octet-stream';
  if (e2e) { const key = await keyFor(chatId); if (!key) throw new Error('Sin clave de cifrado'); body = new Blob([await encBytes(key, await blob.arrayBuffer())], { type: 'application/octet-stream' }); contentType = 'application/octet-stream'; }
  const path = `${chatId}/${S.user.id}/${crypto.randomUUID()}.${e2e ? 'enc' : ext(blob.type, name)}`;
  const { data: { session } } = await sb.auth.getSession(); if (!session) throw new Error('Sesión vencida');
  await new Promise((res, rej) => {
    const x = new XMLHttpRequest();
    x.open('POST', `${SB_URL}/storage/v1/object/media/${path}`);
    x.setRequestHeader('authorization', 'Bearer ' + session.access_token); x.setRequestHeader('apikey', SB_KEY);
    x.setRequestHeader('x-upsert', 'false'); x.setRequestHeader('cache-control', 'max-age=31536000'); x.setRequestHeader('content-type', contentType);
    x.upload.onprogress = e => e.lengthComputable && onprogress?.(e.loaded / e.total);
    x.onload = () => x.status < 300 ? res() : rej(new Error(/exceed|size|413/.test(x.responseText + x.status) ? 'El archivo supera el límite permitido' : 'Error al subir (' + x.status + ')'));
    x.onerror = () => rej(new Error('Sin conexión'));
    x.onabort = () => rej(Object.assign(new Error('Cancelado'), { name: 'AbortError' }));
    signal?.addEventListener('abort', () => x.abort(), { once: true });
    x.send(body);
  });
  cachePut(path, body); // quien sube ya tiene el archivo: abrirlo después no lo vuelve a bajar
  return { path, size: blob.size, mime: (blob.type || 'application/octet-stream').split(';')[0] };
}

// ===== Caché local de multimedia (Cache Storage: web y app nativa; los archivos de chat no cambian nunca) =====
const CACHE = 'duna-media-v1', CKEY = p => 'https://cache.duna.local/' + p, MAXN = 600;
async function cacheGet(path) { try { const r = await (await caches.open(CACHE)).match(CKEY(path)); return r ? await r.blob() : null; } catch { return null; } }
let trimT;
async function cachePut(path, blob) {
  try { const c = await caches.open(CACHE); await c.put(CKEY(path), new Response(blob, { headers: { 'content-type': blob.type || 'application/octet-stream' } }));
    clearTimeout(trimT); trimT = setTimeout(async () => { const ks = await c.keys(); for (const k of ks.slice(0, Math.max(0, ks.length - MAXN))) await c.delete(k); }, 4000); } catch {}
}
// URLs firmadas pedidas en lote (una sola petición para todas las burbujas visibles)
let signQ = new Map(), signT = null;
function signedUrl(path) {
  return new Promise((res, rej) => { if (!signQ.has(path)) signQ.set(path, []); signQ.get(path).push([res, rej]); clearTimeout(signT); signT = setTimeout(flushSign, 12); });
}
async function flushSign() {
  const q = signQ; signQ = new Map(); const paths = [...q.keys()];
  const { data, error } = await sb.storage.from('media').createSignedUrls(paths, 6 * 3600);
  for (const p of paths) { const d = data?.find(x => x.path === p); for (const [res, rej] of q.get(p)) d?.signedUrl ? res(d.signedUrl) : rej(error || new Error(d?.error || 'No disponible')); }
}
// Descarga con progreso (onp 0..1)
async function fetchBlob(url, headers, onp) {
  const r = await fetch(url, { headers }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const total = +r.headers.get('content-length') || 0;
  if (!onp || !total || !r.body) return r.blob();
  const rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onp(got / total); }
  return new Blob(parts, { type: r.headers.get('content-type') || '' });
}
async function rawBlob(path, e2e, onp) {
  let b = await cacheGet(path); if (b) return b;
  if (e2e) { const { data: { session } } = await sb.auth.getSession(); b = await fetchBlob(`${SB_URL}/storage/v1/object/authenticated/media/${path}`, { authorization: 'Bearer ' + session?.access_token, apikey: SB_KEY }, onp); }
  else b = await fetchBlob(await signedUrl(path), {}, onp);
  if (b.size < 20e6) cachePut(path, b);
  return b;
}
const urlCache = new Map();
/** URL lista para mostrar. v = 'pv' (vista previa liviana de la burbuja) o 'full'. Los videos sin cifrar se transmiten (no se descargan enteros). */
export async function mediaUrl(m, v = 'full', onp) {
  const md = m?.media; if (!md) return null;
  if (v === 'pv' && m._localPv) return m._localPv;
  if (m._localUrl) return m._localUrl;
  const path = v === 'pv' ? md.pv : md.path; if (!path) return null;
  if (urlCache.has(path)) return urlCache.get(path);
  const p = (async () => {
    if (!md.e2e && v === 'full' && m.kind === 'video') return signedUrl(path);
    const b = await rawBlob(path, md.e2e, onp);
    if (!md.e2e) return URL.createObjectURL(b);
    const key = await keyFor(m.chat_id); if (!key) throw new Error('Sin clave');
    return URL.createObjectURL(new Blob([await decBytes(key, await b.arrayBuffer())], { type: v === 'pv' ? 'image/webp' : md.mime || 'application/octet-stream' }));
  })();
  urlCache.set(path, p); p.catch(() => urlCache.delete(path));
  return p;
}
export async function mediaBlob(m) { const u = await mediaUrl(m); return (await fetch(u)).blob(); }
export function forgetUrl(path) { urlCache.delete(path); }

// Grabadora de notas de voz (Opus ~24 kbps ≈ 180 KB por minuto)
export class VoiceRecorder {
  async start() {
    dispatchEvent(new Event('duna:rec')); // una grabación detiene cualquier voz de IA DUNA
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const types = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'];
    const mimeType = types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
    this.rec = new MediaRecorder(this.stream, mimeType ? { mimeType, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 });
    this.chunks = []; this.levels = [];
    this.rec.ondataavailable = e => e.data.size && this.chunks.push(e.data);
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = this.ctx.createMediaStreamSource(this.stream); this.an = this.ctx.createAnalyser(); this.an.fftSize = 512; src.connect(this.an);
    const buf = new Uint8Array(this.an.fftSize);
    this.timer = setInterval(() => { this.an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); this.levels.push(m / 128); this.onlevel && this.onlevel(m / 128); }, 100);
    this.t0 = Date.now(); this.rec.start(250);
  }
  get elapsed() { return (Date.now() - this.t0) / 1000; }
  pause() { this.rec?.state === 'recording' && this.rec.pause(); }
  resume() { this.rec?.state === 'paused' && this.rec.resume(); }
  async stop() {
    const done = new Promise(r => this.rec.onstop = r); this.rec.stop(); await done; this.cleanup();
    const blob = new Blob(this.chunks, { type: (this.rec.mimeType || 'audio/webm').split(';')[0] });
    return { blob, dur: this.elapsed, wave: waveform(this.levels) };
  }
  cancel() { try { this.rec && this.rec.state !== 'inactive' && this.rec.stop(); } catch {} this.cleanup(); }
  cleanup() { clearInterval(this.timer); this.stream?.getTracks().forEach(t => t.stop()); this.ctx?.close().catch(() => {}); }
}
function waveform(levels, n = 40) {
  if (!levels.length) return Array(n).fill(2);
  const out = []; for (let i = 0; i < n; i++) { const a = Math.floor(i * levels.length / n), b = Math.max(a + 1, Math.floor((i + 1) * levels.length / n)); out.push(Math.round(2 + 14 * Math.min(1, Math.max(...levels.slice(a, b)) * 1.8))); }
  return out;
}
