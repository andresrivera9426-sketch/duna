// Ajustes y reglas de los efectos de pantalla, sonidos, vibración y stickers animados (ligero: se carga con el chat).
import { S, savePrefs } from '../../services/state.js';

export const EFFECTS = [
  { id: 'confetti', icon: '🎉', label: 'Confeti', dur: 3.4, vib: [20, 40, 20, 40, 60] },
  { id: 'fireworks', icon: '🎆', label: 'Fuegos artificiales', dur: 3.8, vib: [10, 60, 30, 80, 50] },
  { id: 'hearts', icon: '❤️', label: 'Lluvia de corazones', dur: 3.4, vib: [25, 70, 25] },
  { id: 'fire', icon: '🔥', label: 'Fuego', dur: 3, vib: [15, 20, 15, 20, 15, 20, 40] },
  { id: 'lightning', icon: '⚡', label: 'Rayo', dur: 2.2, vib: [60, 40, 120] },
  { id: 'butterflies', icon: '🦋', label: 'Mariposas morpho', dur: 4.2, vib: [8, 50, 8, 50, 8] },
  { id: 'leaves', icon: '🌿', label: 'Selva', dur: 3.8, vib: [10, 60, 10] },
  { id: 'shake', icon: '📳', label: 'Temblor', dur: 2, vib: [40, 30, 40, 30, 60, 30, 80] },
  { id: 'stars', icon: '✨', label: 'Estrellas', dur: 3, vib: [8, 40, 8] },
  { id: 'bubbles', icon: '🫧', label: 'Burbujas', dur: 3.6, vib: [6, 40, 6, 40, 6] },
  { id: 'notes', icon: '🎶', label: 'Notas de salsa', dur: 3.4, vib: [12, 90, 12, 90, 12] },
  { id: 'neon', icon: '💠', label: 'Neón', dur: 2.6, vib: [10, 25, 10, 25, 30] },
  { id: 'snow', icon: '❄️', label: 'Nieve', dur: 4, vib: [6] },
  { id: 'smoke', icon: '💨', label: 'Humo', dur: 3.4, vib: [20, 90, 20] },
  { id: 'cheers', icon: '🍻', label: 'Brindis', dur: 3.2, vib: [15, 40, 15, 40, 60] },
  { id: 'sob', icon: '😭', label: 'Llanto dramático', dur: 3.4, vib: [30, 60, 30, 60, 30, 60, 120] },
  { id: 'coins', icon: '🪙', label: 'Lluvia de plata', dur: 3, vib: [10, 30, 10, 30, 10, 30, 10] },
  { id: 'laugh', icon: '😂', label: 'Carcajada', dur: 2.6, vib: [20, 40, 20, 40, 20, 40, 20] },
  { id: 'mindblown', icon: '🤯', label: 'Mente volada', dur: 2.6, vib: [10, 30, 10, 30, 150] },
  { id: 'kiss', icon: '💋', label: 'Besito', dur: 2.6, vib: [35, 120, 15] },
  { id: 'sleep', icon: '😴', label: 'A dormir', dur: 3.6, vib: [60, 400, 60] },
  { id: 'rain', icon: '🌧️', label: 'Aguacero', dur: 3.6, vib: [5, 30, 5, 30, 5, 30, 5, 30] },
  { id: 'party', icon: '🪩', label: 'Rumba (bajo)', dur: 3, vib: [50, 200, 50, 200, 50, 200, 50] },
  { id: 'rage', icon: '😡', label: 'Rabia', dur: 2.6, vib: [80, 30, 80, 30, 120] },
];
export const FX_BY_ID = Object.fromEntries(EFFECTS.map(e => [e.id, e]));
const DEF = { show18: false, age18: false, on: true, snd: true, vib: true, auto: true, anim: true, vol: 0.6, reduce: null };
export const fxPrefs = () => ({ ...DEF, ...(S.prefs?.fx || {}) });
export function setFx(patch) { S.prefs.fx = { ...(S.prefs.fx || {}), ...patch }; savePrefs(); applyMotion(); }
/** «Reducir movimiento»: ajuste propio de DUNA; si no se tocó, sigue al del teléfono (prefers-reduced-motion). */
export function reduced() { const p = fxPrefs(); if (p.reduce != null) return !!p.reduce; try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } }
export const stillStickers = () => reduced() || fxPrefs().anim === false;
export function applyMotion() { try { document.documentElement.classList.toggle('fx-still', stillStickers()); } catch {} }
try { matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', applyMotion); } catch {}
applyMotion();

// Palabras y emojis que disparan un efecto solos (como en iMessage/Telegram). Solo se usan al ENVIAR: el efecto viaja en el mensaje cifrado.
const AUTO = [
  [/💰|🤑|💸|🪙|💵|quincena/i, 'coins'],
  [/😂|🤣|😆|😹|jajaja/i, 'laugh'],
  [/🤯/, 'mindblown'],
  [/😘|💋|😚|un besito/i, 'kiss'],
  [/😴|💤|🥱|qu[eé] sue[ñn]o/i, 'sleep'],
  [/🌧|☔|⛈|aguacero/i, 'rain'],
  [/🪩|🕺🏻|a rumbear|hoy se rumbea/i, 'party'],
  [/😡|🤬|💢|😤/, 'rage'],
  [/🍻|🥂|🍾|brindemos|brindis|¡salud!|cheers/i, 'cheers'],
  [/🚬|💨/, 'smoke'],
  [/😭|llanto dram/i, 'sob'],
  [/feliz cumplea[ñn]os|cumple feliz|happy birthday|🎂|🎈/i, 'fireworks'],
  [/felicidades|felicitaciones|(?<![a-zá-ú])go+l+(?![a-zá-ú])|campeones|🎉|🥳|🎊/i, 'confetti'],
  [/te amo|te quiero|❤|😍|🥰|💕|💖|💘|💗|💞/i, 'hearts'],
  [/🔥|a todo vapor|¡?fuego/i, 'fire'],
  [/⚡|trueno|rel[aá]mpago/i, 'lightning'],
  [/🦋|mariposa/i, 'butterflies'],
  [/🌿|🍃|🌴|amazon[ií]a|putumayo|selva/i, 'leaves'],
  [/buenas noches|🌙|🌟|✨|⭐/i, 'stars'],
  [/🫧|burbuja/i, 'bubbles'],
  [/🎶|🎵|🎷|🎺|💃|🕺|salsa|rumba/i, 'notes'],
  [/feliz navidad|🎄|❄|⛄|☃/i, 'snow'],
  [/😱|terremoto|temblor/i, 'shake'],
];
export function autoFx(text) {
  const t = (text || '').trim(); if (!t || t.length > 160) return null;
  for (const [re, id] of AUTO) { if (re.test(t) && (id === 'fireworks' || id === 'confetti' || /^[\p{Extended_Pictographic}\s\u200d\ufe0f]+$/u.test(t) || t.length <= 60 || /feliz|te amo|te quiero|buenas noches/i.test(t))) return id; }
  return null;
}
// Stickers +18: los ids empiezan con «x-». Solo se ven si la persona confirmó ser mayor de 18 y activó «Mostrar stickers +18».
export const is18 = id => typeof id === 'string' && id.startsWith('x-');
export const can18 = () => { const p = fxPrefs(); return !!p.age18 && !!p.show18; };
// Emojis sueltos grandes y animados
const ANIM = { heart: /^[❤️💕💖💗💘💞🩷🧡💛💚💙💜🤍🖤🤎]+$/u, laugh: /^[😂🤣😆😹]+$/u, fire: /^[🔥]+$/u, clap: /^[👏🙌🎉🥳🎊]+$/u, wow: /^[😮😲🤯😱]+$/u, love: /^[😍🥰😘💋]+$/u, cry: /^[😭😢🥺😿]+$/u, sleep: /^[😴💤🥱]+$/u, rage: /^[😡🤬😤💢👿]+$/u, dance: /^[🪩🕺💃🎶🎵]+$/u, money: /^[💰🤑💸🪙💵]+$/u };
export function emojiAnim(t) { const s = (t || '').replace(/\uFE0F/g, ''); for (const [k, re] of Object.entries(ANIM)) if (re.test(s)) return k; return 'pop'; }

// «Visto una vez»: cada efecto recibido suena una sola vez por teléfono
const SEEN_K = 'duna-fxseen';
let seenSet = null; const loadSeen = () => seenSet ||= new Set(JSON.parse(localStorage.getItem(SEEN_K) || '[]'));
export const fxSeen = m => loadSeen().has(m.id || m.client_id);
export function fxMark(m) { const s = loadSeen(); s.add(m.id || m.client_id); const a = [...s].slice(-300); seenSet = new Set(a); try { localStorage.setItem(SEEN_K, JSON.stringify(a)); } catch {} }
