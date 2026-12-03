// YouTube Premium en DUNA — solo por vías legítimas. DUNA NO bloquea ni oculta anuncios y NO toca cookies ni sesiones de nadie.
//  · Premium quita los anuncios cuando YouTube sabe quién eres: en la app oficial de YouTube con tu cuenta, o en un navegador donde ya
//    iniciaste sesión en youtube.com (la ayuda de YouTube: «si ves un video dentro de otra app… inicia sesión en la cuenta Premium en ese navegador»).
//  · Dentro de la app de DUNA (Android/iPhone) el reproductor es un WebView: Google bloquea iniciar sesión en WebViews incrustados
//    (disallowed_useragent) y el WebView no comparte sesión con Chrome/Safari ni con la app de YouTube. Por eso en el teléfono el camino
//    es «abrir en la app de YouTube» (enlace universal https://www.youtube.com/watch?v=…&t=…), donde Premium sí aplica.
//  · En web/PWA de escritorio o Chrome se puede usar el reproductor de www.youtube.com (con cookies de YouTube) en lugar de youtube-nocookie.com.
//  · La API de YouTube no informa si alguien tiene Premium: es un ajuste que la persona declara (nunca se verifica ni se guarda en el servidor).
import { S, savePrefs } from '../services/state.js';
import { h, icon } from './ui.js';

const nat = () => !!window.Capacitor?.isNativePlatform?.();
const touch = () => { try { return matchMedia('(pointer:coarse)').matches; } catch { return false; } };
export const isNativeApp = nat;
/** Preferencias: premium (lo declara la persona), app (abrir en YouTube; por defecto en teléfono), web (reproductor www.youtube.com; por defecto en escritorio). */
export function ytPrefs() { const p = S.prefs.yt || {}; return { premium: !!p.premium, app: p.app ?? (nat() || touch()), web: p.web ?? !nat() }; }
export function setYt(patch) { S.prefs.yt = { ...(S.prefs.yt || {}), ...patch }; savePrefs(); }
/** 'app' = se abre en YouTube · 'web' = reproductor de youtube.com con la sesión del navegador · 'normal' = como siempre (puede incluir anuncios). */
export function ytMode() { const p = ytPrefs(); if (!p.premium) return 'normal'; if (p.app) return 'app'; if (p.web && !nat()) return 'web'; return 'normal'; }
/** Dominio del reproductor insertado: con Premium en web se usa www.youtube.com (youtube-nocookie.com nunca lleva la sesión). */
export function ytEmbedHost() { const p = ytPrefs(); return p.premium && p.web && !nat() ? 'www.youtube.com' : 'www.youtube-nocookie.com'; }
export const ytEmbed = id => `https://${ytEmbedHost()}/embed/${id}?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
export function ytUrl(id, { t = 0, vert = false } = {}) { return vert ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}${t > 5 ? '&t=' + Math.floor(t) + 's' : ''}`; }
/** Abre el video en YouTube: enlace universal → app de YouTube si está instalada (Android: enlaces de aplicación; iPhone: Universal Links); si no, el navegador. */
export function openInYouTube(id, o = {}) { window.open(ytUrl(id, o), nat() ? '_system' : '_blank', 'noopener'); }

export const ADS = 'Puede incluir anuncios de la plataforma';
/** Etiqueta de anuncios: solo dice «sin anuncios» donde de verdad aplica (YouTube Premium + app de YouTube o sesión del navegador). */
export function adsLabel(base = ADS) {
  const m = ytMode();
  if (m === 'app') return 'Sin anuncios con tu YouTube Premium';
  if (m === 'web') return 'Sin anuncios si en este navegador tienes sesión de YouTube Premium; si no, ' + base.charAt(0).toLowerCase() + base.slice(1);
  return base;
}
/** Sigue el segundo de reproducción del reproductor insertado (API oficial del iframe) para continuar en YouTube donde ibas. */
export function ytTrack(fr) {
  const st = { t: 0 };
  const on = e => {
    if (!fr.isConnected && st.t) return; if (e.source !== fr.contentWindow) return; let m; try { m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; }
    const t = m?.info?.currentTime; if (typeof t === 'number' && t >= 0) st.t = t;
  };
  addEventListener('message', on);
  fr.addEventListener('load', () => { const hi = () => fr.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'dn', channel: 'widget' }), '*'); hi(); setTimeout(hi, 1500); });
  st.stop = () => removeEventListener('message', on);
  return st;
}
/** Tarjeta que reemplaza al reproductor cuando el modo es «abrir en YouTube». */
export function ytPoster({ id, vert = false, onHere }) {
  return h('div', { class: 'yt-poster' + (vert ? ' vert' : ''), id: 'yt-poster' },
    h('img', { src: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, alt: '', loading: 'lazy' }),
    h('div', { class: 'yt-poster-in' },
      h('button', { class: 'btn primary', id: 'yt-open-app', onclick: () => openInYouTube(id, { vert }) }, icon('play', 18), nat() ? ' Ver en la app de YouTube (sin anuncios)' : ' Ver en YouTube (sin anuncios)'),
      h('button', { class: 'btn link', id: 'yt-here', onclick: onHere }, 'Ver aquí en DUNA (puede incluir anuncios)')));
}
/** Botón «Continuar en YouTube» (con el minuto actual) para quien tiene Premium y está viendo el reproductor insertado. */
export function ytContinueBtn(id, tracker, vert = false) {
  if (!ytPrefs().premium) return null;
  return h('button', { class: 'btn ghost sm', id: 'yt-continue', onclick: () => openInYouTube(id, { t: tracker?.t || 0, vert }) }, icon('external', 14), ' Continuar en YouTube sin anuncios');
}
