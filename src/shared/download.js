// Enlaces de descarga (APK, zip, archivos de Google Drive…): no se abren en el lector; se descargan.
// Android 1.0.10+: gestor de descargas con progreso y, si es una APK, abre el instalador al terminar.
// Android 1.0.9: gestor de descargas (tocar la notificación "Descarga completa" abre el instalador).
// Web: descarga normal del navegador.
import { sb } from '../services/sb.js';
import { h, icon, toast, sheet, fmtSize } from './ui.js';

const FILE_EXT = /\.(apk|xapk|apks|zip|rar|7z|tar|gz|exe|msi|dmg|iso|bin)$/i;
/** ID de un archivo de Google Drive en cualquiera de sus formatos de enlace */
export function driveId(url) {
  let u; try { u = new URL(url); } catch { return null; }
  if (!/^(drive|docs)\.google\.com$|^drive\.usercontent\.google\.com$/.test(u.hostname)) return null;
  const m = u.pathname.match(/\/file\/d\/([A-Za-z0-9_-]{10,})/); if (m) return m[1];
  if (/^\/(uc|open|download)$/.test(u.pathname) || u.hostname === 'drive.usercontent.google.com') return u.searchParams.get('id');
  return null;
}
/** URL directa de descarga (Drive /view → drive.usercontent…/download; Dropbox dl=1) */
export function directUrl(url) {
  const id = driveId(url); if (id) return `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t`;
  try { const u = new URL(url); if (/dropbox\.com$/.test(u.hostname) && u.searchParams.get('dl') === '0') { u.searchParams.set('dl', '1'); return u.toString(); } } catch {}
  return url;
}
/** ¿Vale la pena preguntar si es una descarga? (sin red: solo por la forma del enlace) */
export function maybeDownload(url) {
  let u; try { u = new URL(url); } catch { return false; }
  return FILE_EXT.test(u.pathname) || !!driveId(url) || /[?&](dl|download)=1\b/.test(u.search) || /\/download\b/.test(u.pathname) && /usercontent|github\.com|gitlab|sourceforge/.test(u.hostname);
}
/** Lee las cabeceras en el servidor (sin descargar el archivo): nombre, tipo, tamaño */
export async function probe(url) {
  const direct = directUrl(url);
  const { data, error } = await sb.functions.invoke('vista-enlace', { body: { url: direct, mode: 'probe' } });
  if (error || data?.error) throw new Error(data?.error || 'No se pudo revisar el enlace');
  return { ...data, direct };
}
const native = () => document.documentElement.classList.contains('native');
let listening = false; const bars = new Map();
async function nativeDl(info) {
  const N = await import('../services/native.js');
  const i = (await N.nativeInfo()) || {};
  const name = info.name || (info.apk ? 'app.apk' : 'archivo');
  if ((i.dl || 0) >= 2) {
    if (!listening) { listening = true; N.Duna.addListener('download', onEvent); }
    const r = await N.Duna.downloadFile({ url: info.direct, name, mime: info.apk ? 'application/vnd.android.package-archive' : info.type || null, install: !!info.apk });
    progressToast(r.id, name, info.size);
    return;
  }
  // APK 1.0.9: el gestor de descargas existe; el instalador se abre desde la notificación al terminar
  if (info.apk) {
    await N.Duna.downloadApk({ url: info.direct, version: name.replace(/\.apk$/i, ''), name });
    toast('Descargando ' + name + '… Al terminar, toca la notificación “Descarga completa” para instalar.', 9000);
  } else { window.open(info.direct, '_system', 'noopener'); }
}
function progressToast(id, name, size) {
  const bar = h('i', { style: { width: '0%' } }), txt = h('small', null, 'Iniciando…');
  const el = h('div', { class: 'dl-toast', id: 'dl-' + id, role: 'status' }, icon('download', 20), h('div', { class: 'grow' }, h('b', null, name), h('div', { class: 'dl-bar' }, bar), txt));
  document.body.append(el); bars.set(String(id), { el, bar, txt, size });
}
function onEvent(e) {
  const b = e.id != null ? bars.get(String(e.id)) : [...bars.values()].pop();
  if (e.status === 'permission') return permissionHelp(e.name);
  if (e.status === 'installer') { permSheet?.close(); permSheet = null; toast('Abriendo el instalador de Android…'); return; }
  if (!b) return;
  const total = e.total > 0 ? e.total : b.size || 0;
  if (e.status === 'running' || e.status === 'pending' || e.status === 'paused') {
    const pct = total ? Math.min(100, Math.round(e.done * 100 / total)) : 0; b.bar.style.width = pct + '%';
    b.txt.textContent = (e.status === 'paused' ? 'En pausa (esperando red) · ' : '') + (total ? `${fmtSize(e.done || 0)} de ${fmtSize(total)} · ${pct}%` : fmtSize(e.done || 0));
  } else if (e.status === 'success') { b.bar.style.width = '100%'; b.txt.textContent = /\.apk$/i.test(e.name || '') ? 'Descargada · abriendo instalador' : 'Descargada en Descargas'; setTimeout(() => b.el.remove(), 4000); bars.delete(String(e.id)); }
  else { b.txt.textContent = 'No se pudo descargar' + (e.reason ? ' (' + e.reason + ')' : ''); b.el.classList.add('err'); setTimeout(() => b.el.remove(), 6000); bars.delete(String(e.id)); }
}
let permSheet = null;
function permissionHelp(name) {
  permSheet?.close(); permSheet = sheet('Permitir instalar apps', h('div', { class: 'form' },
    h('p', null, `Para instalar ${name || 'la app'}, Android pide que autorices a DUNA a “instalar apps desconocidas”.`),
    h('p', { class: 'fine' }, 'Se abrió esa pantalla: activa “Permitir de esta fuente” y vuelve a DUNA; el instalador se abre solo. Instala únicamente apps que esperas y de personas de confianza.'),
    h('button', { class: 'btn primary', onclick: () => import('../services/native.js').then(N => N.Duna.openInstallSettings()) }, 'Abrir el ajuste')));
}
/** Abre un enlace que parece descarga: lo revisa y lo descarga (o devuelve false si es una página normal) */
export async function handleDownload(url) {
  let info; try { info = await probe(url); } catch { return false; }
  if (!info.download) return false;
  const go = async () => {
    s?.close();
    if (native()) await nativeDl(info).catch(e => toast('No se pudo descargar: ' + e.message));
    else { const a = h('a', { href: info.direct, download: info.name || '', rel: 'noopener' }); document.body.append(a); a.click(); a.remove(); toast('Descargando ' + (info.name || 'archivo') + '…'); }
  };
  const s = sheet(info.apk ? 'Instalar app' : 'Descargar archivo', h('div', { class: 'form dl-sheet' },
    h('div', { class: 'dl-file' }, h('span', { class: 'doc-ic', style: { '--dc': info.apk ? '#1E7B45' : '#4C545C' } }, info.apk ? 'APK' : (info.name.split('.').pop() || '').slice(0, 4).toUpperCase()),
      h('div', null, h('b', null, info.name || 'archivo'), h('small', null, [info.apk ? 'App de Android' : info.type, info.size ? fmtSize(info.size) : null, new URL(info.url).hostname].filter(Boolean).join(' · ')))),
    info.apk && native() ? h('p', { class: 'fine' }, 'DUNA la descarga con el gestor de Android y, al terminar, abre el instalador. La primera vez Android te pedirá permitir que DUNA instale apps.') : null,
    info.apk && !native() ? h('p', { class: 'fine' }, 'Es una app de Android: ábrela en el teléfono para instalarla.') : null,
    h('button', { class: 'btn primary', id: 'dl-go', onclick: go }, icon('download', 18), info.apk ? (native() ? 'Descargar e instalar' : 'Descargar APK') : 'Descargar')));
  return true;
}
