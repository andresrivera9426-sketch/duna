// MATI · parte mínima que se carga al inicio: fila fijada en Chats, avatar quieto, vista previa y el check-in suave de mañana/noche.
// Todo lo demás (chat, avatar animado, tareas, memoria, voz) vive en mati.js y se descarga al abrir a MATI.
import { h } from '../../shared/ui.js';
import { S, emit } from '../../services/state.js';
export const MATI_ID = 'mati';
// avatar quieto (mismo diseño que el animado, sin animación) para la lista
export const MATI_SVG = '<svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true" style="display:block;overflow:visible;filter:drop-shadow(0 0 4px rgba(255,143,198,.55))"><defs><radialGradient id="mtl" cx="42%" cy="36%" r="70%"><stop offset="0" stop-color="#FFE0EE"/><stop offset=".55" stop-color="#FF8FC6"/><stop offset="1" stop-color="#B07BFF"/></radialGradient></defs><path fill="url(#mtl)" d="M60 23C82 22 99 38 98 60S83 101 60 101 21 84 22 61 38 24 60 23Z"/><ellipse cx="46" cy="38" rx="13" ry="7" fill="#fff" opacity=".38" transform="rotate(-24 46 38)"/><ellipse cx="35" cy="71" rx="7" ry="4.2" fill="#FF5C9A" opacity=".4"/><ellipse cx="85" cy="71" rx="7" ry="4.2" fill="#FF5C9A" opacity=".4"/><ellipse cx="46" cy="60" rx="6.2" ry="6.4" fill="#2B1B4D"/><ellipse cx="74" cy="60" rx="6.2" ry="6.4" fill="#2B1B4D"/><circle cx="48" cy="57.5" r="2.1" fill="#fff"/><circle cx="76" cy="57.5" r="2.1" fill="#fff"/><path d="M50 75Q60 83 70 75Q60 78 50 75Z" fill="#4A1C3F" stroke="#2B1B4D" stroke-width="1.6" stroke-linejoin="round"/></svg>';
export function matiAvatar(size = 48) { return h('span', { class: 'avatar mati-av-mini', style: { width: size + 'px', height: size + 'px', background: 'transparent' }, html: MATI_SVG }); }
const key = () => 'duna-mati-last:' + (S.user?.id || '');
export function matiLast() { try { return JSON.parse(localStorage.getItem(key()) || 'null'); } catch { return null; } }
export function setMatiLast(x, unread = false) { try { localStorage.setItem(key(), JSON.stringify({ ...x, unread })); } catch {} emit('chats'); }
export function matiRowPreview() { const l = matiLast(); return l?.t ? (l.r === 'u' ? 'Tú: ' : '') + String(l.t).replace(/[*_~]/g, '').replace(/\s+/g, ' ').slice(0, 90) : 'Tu compañía 💗 y tu amiga para tareas y recordatorios'; }
const slot = (d = new Date()) => { const hr = d.getHours(); return hr >= 5 && hr < 12 ? 'manana' : hr >= 18 && hr <= 23 ? 'noche' : ''; };
/**
 * Check-in suave: como mucho uno en la mañana y uno en la noche, solo si ya conoces a MATI, los check-ins están activos y no hablaron
 * en las últimas 3 horas (el servidor lo vuelve a validar). No abre nada: deja el mensaje en su chat con un punto de no leído.
 * En la app Android, además, mantiene programados los avisos de tus recordatorios (notificación local).
 */
export async function matiBackground() {
  if (!S.user || !S.prefs.matiOk) return;
  if (window.Capacitor?.isNativePlatform?.()) import('./mati.js').then(m => m.syncReminders()).catch(() => {});
  const s = slot(); if (!s || S.prefs.mati?.checkins === false) return;
  const k = 'duna-mati-ci:' + S.user.id, tag = new Date().toDateString() + ':' + s;
  if (localStorage.getItem(k) === tag || S.current === MATI_ID) return;
  localStorage.setItem(k, tag);
  try {
    const { sb } = await import('../../services/sb.js');
    const { data } = await sb.functions.invoke('mati', { body: { mode: 'checkin', me: S.me?.display_name || '' } });
    if (data?.reply) { setMatiLast({ r: 'm', t: data.reply, at: data.at || new Date().toISOString(), mood: data.mood }, S.current !== MATI_ID); }
  } catch {}
}
