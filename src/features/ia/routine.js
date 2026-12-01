// IA DUNA "Tu día": aprende en este teléfono a qué horas sueles empezar y dejar DUNA (nada sale del teléfono),
// muestra por la mañana una tarjeta con clima, recordatorios de hoy, chats sin leer, una actividad sugerida y titulares,
// y propone el Modo descanso según tu rutina. No llama a la IA del servidor: todo se calcula aquí.
import { S } from '../../services/state.js';
import { h, toast } from '../../shared/ui.js';
const uid = () => S.user?.id || 'anon';
const KEY = () => 'duna-rutina:' + uid();
const pref = (k, d = true) => S.prefs.ia?.[k] ?? d;
const load = () => { try { return JSON.parse(localStorage.getItem(KEY())) || {}; } catch { return {}; } };
const store = o => { try { localStorage.setItem(KEY(), JSON.stringify(o)); } catch {} };
/** Día lógico: termina a las 4 a. m. (usar DUNA a la 1 a. m. cuenta para el día anterior, con minutos > 1440). */
function dayKey(d = new Date()) { const x = new Date(d); if (x.getHours() < 4) x.setDate(x.getDate() - 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }
function minOfDay(d = new Date()) { const m = d.getHours() * 60 + d.getMinutes(); return d.getHours() < 4 ? m + 1440 : m; }
/** Registra el uso (primer y último minuto del día). Se llama al abrir DUNA y al volver a ella. */
export function track(now = new Date()) {
  if (!pref('routine')) return;
  const o = load(); const k = dayKey(now), m = minOfDay(now);
  const d = o[k] || { f: m, l: m }; d.f = Math.min(d.f, m); d.l = Math.max(d.l, m); o[k] = d;
  const keys = Object.keys(o).sort(); for (const x of keys.slice(0, Math.max(0, keys.length - 30))) delete o[x];
  store(o);
}
const median = a => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : Math.round((s[n / 2 - 1] + s[n / 2]) / 2)) : null; };
/** Rutina aprendida: medianas de inicio y fin; necesita ≥3 días con ≥2 h entre el primer y el último uso. */
export function learned() {
  const o = load(); const days = Object.entries(o).filter(([k, d]) => k !== dayKey() && d.l - d.f >= 120).map(([, d]) => d);
  if (days.length < 3) return { days: days.length };
  return { days: days.length, wake: median(days.map(d => d.f)), sleep: median(days.map(d => d.l)) };
}
const r15 = m => ((Math.round(m / 15) * 15) % 1440 + 1440) % 1440;
/** Modo descanso propuesto: desde 30 min después de tu hora habitual de dejar DUNA hasta 30 min antes de empezar. */
export function restSuggestion(L = learned()) { if (L.wake == null) return null; return { start: r15(L.sleep + 30), end: r15(L.wake - 30) }; }
export function fmtMin(m) { m = ((m % 1440) + 1440) % 1440; const d = new Date(2000, 0, 1, Math.floor(m / 60), m % 60); return d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }); }
export function forgetRoutine() { localStorage.removeItem(KEY()); }
/** Clima de la primera ciudad de DUNA Clima (o Bogotá), Open-Meteo, caché 30 min. */
export async function weather() {
  let c = { name: 'Bogotá', lat: 4.711, lon: -74.0721 };
  try { const l = JSON.parse(localStorage.getItem('duna-clima-cities')); if (l?.[0]?.lat != null) c = l[0]; } catch {}
  const ck = 'duna-rutina-wx:' + c.lat + ',' + c.lon;
  try { const x = JSON.parse(sessionStorage.getItem(ck)); if (x && Date.now() - x.at < 30 * 60e3) return x.w; } catch {}
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=1&timezone=auto`);
  if (!r.ok) throw new Error('clima ' + r.status);
  const j = await r.json();
  const w = { city: String(c.name).split(',')[0], now: Math.round(j.current?.temperature_2m), code: j.current?.weather_code, max: Math.round(j.daily?.temperature_2m_max?.[0]), min: Math.round(j.daily?.temperature_2m_min?.[0]), rain: j.daily?.precipitation_probability_max?.[0] ?? null };
  try { sessionStorage.setItem(ck, JSON.stringify({ at: Date.now(), w })); } catch {}
  return w;
}
/** Actividad sugerida según el clima (reglas locales). */
export function activity(w) {
  if (!w) return '🚶 Una caminata corta de 15 minutos activa el día.';
  if (w.rain != null && w.rain >= 60) return '☔ Probable lluvia: lleva paraguas; buen día para un plan bajo techo (café, museo o cine).';
  if (w.max >= 27) return '🥤 Día caluroso: hidrátate y deja el ejercicio para temprano o al atardecer.';
  if (w.max <= 14) return '🧥 Día frío: abrígate; una bebida caliente y un plan tranquilo.';
  return '🚶 Buen clima para caminar o salir en bici un rato.';
}
const todayStr = () => dayKey();
/** ¿Se muestra la tarjeta? Desde una hora antes de tu inicio habitual (no antes de las 4 a. m.) hasta el mediodía. */
export function showToday(now = new Date()) {
  if (!pref('morning')) return false;
  if (localStorage.getItem('duna-ia-today-hidden') === todayStr()) return false;
  if (localStorage.getItem('duna-ia-today-force') === '1') return true;
  const m = now.getHours() * 60 + now.getMinutes(); const L = learned();
  return m >= Math.max(240, (L.wake ?? 300) - 60) && m < 720;
}
let busy = false;
/** Monta la tarjeta "Tu día" en #ia-today (pantalla de chats). */
export async function mountToday() {
  const box = document.getElementById('ia-today'); if (!box) return;
  if (!showToday()) { box.innerHTML = ''; return; }
  if (busy || box.querySelector('.ia-today-card')) return; busy = true;
  try {
    const name = (S.me?.display_name || '').split(' ')[0];
    const card = h('section', { class: 'ia-today-card', 'aria-label': 'Tu día con IA DUNA' },
      h('header', { class: 'it-head' }, h('b', null, (new Date().getHours() < 12 ? '☀️ Buenos días' : new Date().getHours() < 19 ? '🌤️ Buenas tardes' : '🌙 Buenas noches') + (name ? ', ' + name : '')), h('span', { class: 'it-badge' }, '✦ IA DUNA · en tu teléfono'),
        h('button', { class: 'it-hide', id: 'ia-today-hide', 'aria-label': 'Ocultar por hoy', onclick: () => { localStorage.setItem('duna-ia-today-hidden', todayStr()); localStorage.removeItem('duna-ia-today-force'); box.innerHTML = ''; toast('Tarjeta oculta hasta mañana'); } }, 'Ocultar por hoy')));
    const wx = h('p', { class: 'it-line it-wx' }, '🌤️ Consultando el clima…'); card.append(wx);
    const today = new Date(); const end = new Date(today); end.setHours(23, 59, 59, 999);
    let rem = [];
    try { const N = await import('../miniapps/apps/notas.js'); rem = N.reminders().filter(n => { const t = new Date(n.at); return t >= today && t <= end; }).sort((a, b) => new Date(a.at) - new Date(b.at)); } catch {}
    for (const n of rem.slice(0, 3)) card.append(h('p', { class: 'it-line it-rem' }, '📌 ' + new Date(n.at).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) + ' · ' + n.text));
    const unread = [...S.chats.values()].filter(c => c.type !== 'community' && !c.archived && (c.unread > 0 || c.marked_unread)).length;
    card.append(h('p', { class: 'it-line it-unread' }, unread ? `💬 ${unread} chat${unread > 1 ? 's' : ''} sin leer` : '💬 Estás al día con tus chats'));
    const act = h('p', { class: 'it-line it-act' }, pref('activities') ? activity(null) : ''); if (pref('activities')) card.append(act);
    const news = h('div', { class: 'it-news' }); card.append(news);
    const sug = restSuggestion();
    if (sug && !S.prefs.quiet?.on) card.append(h('button', { class: 'chip it-rest', id: 'ia-rest', onclick: () => import('../settings/notifdiag.js').then(m => m.quietSheet(sug)) }, `🌙 Modo descanso de ${fmtMin(sug.start)} a ${fmtMin(sug.end)}`));
    box.innerHTML = ''; box.append(card);
    weather().then(w => { wx.textContent = `🌤️ ${w.city}: ${w.now}° ahora · máx ${w.max}° / mín ${w.min}°` + (w.rain != null ? ` · lluvia ${w.rain}%` : ''); if (pref('activities')) act.textContent = activity(w); })
      .catch(() => { wx.textContent = '🌤️ Clima no disponible ahora'; });
    Promise.all([import('../../shared/kit.js'), import('../news/news.js')]).then(([K, NW]) => K.feed({ type: 'news', cat: 'portada' }).then(items => {
      for (const it of (items || []).slice(0, 2)) news.append(h('button', { class: 'it-line it-nw', onclick: () => NW.readNews(it) }, '📰 ' + it.t));
    })).catch(() => {});
  } finally { busy = false; }
}
