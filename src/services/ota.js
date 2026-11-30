/* global __DUNA_V__ */
// Actualizaciones "en caliente" del código web dentro de la APK (Capacitor + @capgo/capacitor-updater en modo manual, sin nube).
// GitHub Pages publica ota/manifest.json + ota/duna-<versión>.zip (ver tools/ota.mjs). La app:
//  1) al arrancar confirma que este bundle funciona (notifyAppReady); si un bundle nuevo no lo hace en 12 s, el plugin vuelve solo al anterior;
//  2) busca el manifiesto al abrir y al volver a primer plano (máx. cada 15 min), descarga el zip y el plugin verifica su SHA-256;
//  3) lo aplica al abrir la app en frío o al volver a primer plano, nunca con una llamada, un chat abierto o audio sonando.
// Si el manifiesto pide una APK más nueva (minNative > versionCode instalado) no descarga nada y muestra un aviso discreto.
import { registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { S } from './state.js';

const Up = registerPlugin('CapacitorUpdater');
export const OTA_URL = 'https://andresrivera9426-sketch.github.io/duna/ota/manifest.json';
const K = { ready: 'duna.ota.ready', bad: 'duna.ota.bad', done: 'duna.ota.done', last: 'duna.ota.check' };
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const put = (k, v) => v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v));
const newer = (a, b) => String(a || '') > String(b || ''); // versiones = sello de build AAAAMMDDHHMM (misma longitud)
let busy = false, nativeBuild = 0, apkNotice = null;

/** Antes de pintar nada: si ya hay un bundle descargado y verificado, se activa aquí (la pantalla de inicio aún cubre la recarga). */
const markBad = v => { if (!v) return; const bad = get(K.bad) || []; if (!bad.includes(v)) put(K.bad, [...bad, v].slice(-10)); if (get(K.ready)?.version === v) put(K.ready, null); };
export async function applyPendingAtLaunch() {
  // Se intentó pasar a `done` pero sigue corriendo otra versión: el bundle nuevo falló y el plugin hizo rollback → no reintentar
  const tried = get(K.done); if (tried && tried !== __DUNA_V__) { markBad(tried); put(K.done, null); return false; }
  const r = get(K.ready);
  if (!r || !newer(r.version, __DUNA_V__) || (get(K.bad) || []).includes(r.version)) { if (r) put(K.ready, null); return false; }
  try { put(K.done, r.version); return await Promise.race([Up.set({ id: r.id }).then(() => true), new Promise(res => setTimeout(() => res(false), 5000))]); } // set() recarga el WebView: no se ejecuta nada más
  catch (e) { console.warn('ota set', e); put(K.ready, null); put(K.done, null); return false; }
}

/** El bundle arrancó bien: confirma (evita el rollback), registra fallos previos y programa la búsqueda. */
export async function otaReady(hooks = {}) {
  await Up.notifyAppReady().catch(() => {});
  const failed = await Up.getFailedUpdate?.().catch(() => null);
  markBad(failed?.bundle?.version);
  Up.addListener('updateFailed', e => markBad(e?.bundle?.version)).catch?.(() => {});
  const info = await App.getInfo().catch(() => ({})); nativeBuild = +info.build || 0;
  const done = get(K.done);
  if (done) { put(K.done, null); if (done === __DUNA_V__) setTimeout(() => hooks.toast?.('DUNA se actualizó'), 1500); else markBad(done); }
  setTimeout(() => check(hooks), 4000);
  App.addListener('appStateChange', ({ isActive }) => { if (isActive) resume(hooks); });
}

async function safeNow() {
  if (S.current) return false; // chat abierto
  if (document.documentElement.classList.contains('mp-on')) return false; // radio/audio en el mini reproductor
  const calls = await import('../features/calls/calls.js').catch(() => null);
  return !calls?.inCall?.();
}
async function resume(hooks) {
  const r = get(K.ready);
  if (r && newer(r.version, __DUNA_V__) && await safeNow()) { put(K.done, r.version); return Up.set({ id: r.id }).catch(() => { put(K.done, null); }); }
  if (Date.now() - (get(K.last) || 0) > 15 * 60e3) check(hooks);
}

/** Busca una versión nueva y la deja descargada y verificada para el próximo arranque o regreso a la app. */
export async function check(hooks = {}, manual = false) {
  if (busy || !navigator.onLine) return 'offline';
  busy = true; put(K.last, Date.now());
  try {
    const m = await fetch(OTA_URL + '?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : null);
    if (!m?.version || !m.url || !/^[a-f0-9]{64}$/.test(m.checksum || '')) return 'sin manifiesto';
    if (nativeBuild && m.minNative > nativeBuild) { if (m.apk?.url) hooks.apkNotice?.(m.apk); apkNotice = m.apk; return 'requiere apk'; }
    if (!newer(m.version, __DUNA_V__)) return 'al día';
    if ((get(K.bad) || []).includes(m.version)) return 'versión descartada';
    if (get(K.ready)?.version === m.version) return 'lista';
    const b = await Up.download({ url: m.url, version: m.version, checksum: m.checksum });
    put(K.ready, { id: b.id, version: m.version });
    if (manual && await safeNow()) { put(K.done, m.version); await Up.set({ id: b.id }); }
    return 'descargada';
  } catch (e) { console.warn('ota', e); return 'error'; }
  finally { busy = false; }
}

export async function otaInfo() {
  const c = await Up.current().catch(() => null);
  return { web: __DUNA_V__, bundle: c?.bundle?.id || 'builtin', native: c?.native, build: nativeBuild, apk: apkNotice };
}
