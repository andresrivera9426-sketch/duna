// IA DUNA en el teléfono (sin gastar cuota ni enviar nada a internet):
//  · texto predictivo: modelo n-grama que aprende SOLO de lo que tú escribes, guardado en este dispositivo, + diccionario de español de Colombia
//  · respuestas rápidas inteligentes según el último mensaje recibido
//  · detección de recordatorios ("mañana a las 3", "el viernes a las 10 a. m.")
import { S } from '../../services/state.js';

// Diccionario base (palabras frecuentes del español hablado en Colombia, en orden aproximado de uso)
const BASE = ('que de no a la el y en lo es un por me se con para los una su si te las mi al del ya pero como más bien sí eso esto está muy hay todo qué yo tu tú hola gracias bueno buenos buenas días tardes noches ' +
  'listo dale vale claro también ahora hoy mañana ayer tarde noche luego después antes ahorita rato momento semana mes año hora horas minutos cuando donde dónde cómo cuándo porque porqué ' +
  'quiero puedo tengo voy vamos estoy estás estamos vas va viene vengo hacer hago hice decir dime digo dijo saber sé sabes ver veo nos vemos llamar llamo llamada mensaje mando mandé envío enviar ' +
  'casa trabajo oficina universidad colegio reunión almuerzo desayuno comida cena plata pago pagar precio cuenta favor parce parcero chévere bacano berraco juicio hágale háblame quiubo melo ' +
  'amigo amiga mamá papá hermano hermana familia niños mor amor gordo gorda señor señora doctor doctora jefe equipo grupo foto video audio documento ubicación ' +
  'perfecto excelente genial súper delicioso bonito bonita feliz contento contenta cansado cansada enfermo ocupado ocupada pendiente pendientes seguro segura obvio exacto ' +
  'entonces igual siempre nunca nada algo alguien nadie mucho poco poquito bastante demasiado mejor peor primero último otra otro mismo cada todos todas ' +
  'confirmo confirmar espero esperar avísame avisame cuéntame cuéntenme escríbeme recuérdame recuerda olvidé llego llegué salgo salí estoy saliendo voy saliendo ' +
  'lunes martes miércoles jueves viernes sábado domingo enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre ' +
  'bogotá medellín cali barranquilla cartagena bucaramanga pereira manizales colombia transmilenio metro uber taxi bus carro moto').split(' ');
// Frases típicas: palabra → siguientes probables
const NEXT = { hola: ['cómo', 'qué', 'buenas'], buenos: ['días'], buenas: ['tardes', 'noches'], qué: ['más', 'hubo', 'tal', 'hora', 'pena'], cómo: ['estás', 'vas', 'así', 'te'], muchas: ['gracias'], mil: ['gracias'],
  nos: ['vemos', 'hablamos'], de: ['una', 'nada', 'acuerdo', 'verdad'], con: ['gusto', 'mucho'], a: ['la', 'las', 'qué', 'la orden'], la: ['orden', 'próxima'], las: ['3', '4', '5', '8'], por: ['favor', 'qué', 'fa'],
  te: ['quiero', 'aviso', 'llamo', 'escribo', 'mando', 'cuento'], ya: ['voy', 'llegué', 'casi', 'te'], estoy: ['llegando', 'saliendo', 'en', 'bien'], voy: ['saliendo', 'para', 'llegando', 'a'], que: ['si', 'no', 'bien', 'pena'],
  un: ['momento', 'rato', 'abrazo', 'beso'], todo: ['bien', 'listo', 'bien?'], muy: ['bien', 'bueno', 'rico'], está: ['bien', 'listo', 'muy'], feliz: ['día', 'cumpleaños', 'noche'], buen: ['día', 'provecho', 'viaje'], me: ['avisas', 'cuentas', 'parece'],
  'no': ['puedo', 'sé', 'te', 'hay'], sí: ['señor', 'claro', 'claro,'], listo: ['entonces', 'gracias'], dale: ['pues', 'listo'], hablamos: ['más', 'luego'], mañana: ['a', 'te', 'nos'], hoy: ['no', 'a', 'en'] };
const BASEW = new Map(BASE.map((w, i) => [w, Math.max(1, 30 - Math.floor(i / 12))]));

const KEY = () => 'duna-ia-ngram:' + (S.user?.id || 'anon');
let M = null, saveT = null;
function model() {
  if (M) return M;
  try { M = JSON.parse(localStorage.getItem(KEY()) || 'null'); } catch { M = null; }
  if (!M || M.v !== 1) M = { v: 1, u: {}, b: {}, t: {}, r: {}, n: 0, last: 0 };
  return M;
}
function persist() { clearTimeout(saveT); saveT = setTimeout(() => { prune(); try { localStorage.setItem(KEY(), JSON.stringify(M)); } catch { /* lleno: se poda más */ prune(0.5); try { localStorage.setItem(KEY(), JSON.stringify(M)); } catch {} } }, 800); }
function prune(f = 1) {
  const cap = (o, n) => { const k = Object.keys(o); if (k.length <= n) return; k.sort((a, b) => o[b] - o[a]); for (const x of k.slice(n)) delete o[x]; };
  cap(M.u, 4000 * f); cap(M.b, 6000 * f); cap(M.t, 5000 * f); cap(M.r, 120 * f);
}
export const tokens = s => (s.toLowerCase().normalize('NFC').match(/[\p{L}\p{N}']+|[.!?¿¡]/gu) || []);

/** Aprende de un mensaje que TÚ escribiste. Nada sale del teléfono. */
export function learn(text, at = Date.now()) {
  if (!text || S.prefs?.ia?.predict === false) return;
  const m = model(); if (/^@IA\b/i.test(text) || /https?:\/\//.test(text) && text.length < 40) return;
  const tk = tokens(text).filter(t => !/^[.!?¿¡]$/.test(t));
  for (let i = 0; i < tk.length; i++) {
    const w = tk[i]; if (w.length > 24) continue;
    m.u[w] = (m.u[w] || 0) + 1;
    if (i > 0) { const k = tk[i - 1] + ' ' + w; m.b[k] = (m.b[k] || 0) + 1; }
    if (i > 1) { const k = tk[i - 2] + ' ' + tk[i - 1] + ' ' + w; m.t[k] = (m.t[k] || 0) + 1; }
  }
  const short = text.trim(); if (short.length <= 28 && !/\n/.test(short)) m.r[short] = (m.r[short] || 0) + 1;
  m.n++; m.last = Math.max(m.last, at); persist();
}
/** Aprende de tus mensajes ya cargados en un chat (solo los nuevos desde la última vez). */
export function learnFrom(msgs) {
  if (S.prefs?.ia?.predict === false) return 0;
  const m = model(), from = m.last; let n = 0;
  for (const x of msgs || []) { if (x.sender_id !== S.user?.id || x.kind !== 'text' || !x.body || x._err || x.deleted_for_all) continue; const t = +new Date(x.created_at); if (t <= from) continue; learn(x.body, t); n++; }
  return n;
}
export function forget() { M = { v: 1, u: {}, b: {}, t: {}, r: {}, n: 0, last: 0 }; localStorage.removeItem(KEY()); }
export function stats() { const m = model(); return { words: Object.keys(m.u).length, pairs: Object.keys(m.b).length, msgs: m.n }; }

const cap1 = (w, ctx) => /(^|[.!?¿¡]\s*)$/.test(ctx.trimEnd()) || !ctx.trim() ? w.charAt(0).toUpperCase() + w.slice(1) : w;
const strip = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Hasta 3 sugerencias para lo que va escrito: completa la palabra actual o propone la siguiente. */
export function predict(before) {
  if (S.prefs?.ia?.predict === false) return [];
  const m = model();
  const partial = /[\p{L}\p{N}']$/u.test(before) ? before.match(/[\p{L}\p{N}']+$/u)[0] : '';
  const ctx = before.slice(0, before.length - partial.length);
  const prev = tokens(ctx).filter(t => !/^[.!?¿¡]$/.test(t)).slice(-2);
  const p1 = prev[1] ?? prev[0], p2 = prev.length > 1 ? prev[0] : null;
  const sc = new Map(); const add = (w, s) => sc.set(w, (sc.get(w) || 0) + s);
  if (partial) {
    const lp = strip(partial.toLowerCase());
    for (const [w, c] of Object.entries(m.u)) if (strip(w).startsWith(lp) && w.length > lp.length - 0) add(w, c * 6);
    for (const [w, c] of BASEW) if (strip(w).startsWith(lp)) add(w, c);
    if (p1) { for (const [k, c] of Object.entries(m.b)) { const [a, b] = k.split(' '); if (a === p1 && strip(b).startsWith(lp)) add(b, c * 25); } (NEXT[p1] || []).forEach((w, i) => strip(w).startsWith(lp) && add(w, 40 - i * 6)); }
    if (p1 && p2) for (const [k, c] of Object.entries(m.t)) { const [a, b, d] = k.split(' '); if (a === p2 && b === p1 && strip(d).startsWith(lp)) add(d, c * 60); }
    sc.delete(partial.toLowerCase()); // ya está escrita… salvo que le falte la tilde
    const accent = [...sc.keys()].find(w => strip(w) === lp && w !== partial.toLowerCase()); if (accent) add(accent, 1e6);
  } else if (p1) {
    for (const [k, c] of Object.entries(m.b)) { const [a, b] = k.split(' '); if (a === p1) add(b, c * 25); }
    if (p2) for (const [k, c] of Object.entries(m.t)) { const [a, b, d] = k.split(' '); if (a === p2 && b === p1) add(d, c * 60); }
    (NEXT[p1] || []).forEach((w, i) => add(w, 30 - i * 5));
  }
  return [...sc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w]) => ({ word: cap1(w, ctx), partial }));
}

const hour = () => new Date().getHours();
const saludo = () => hour() < 12 ? 'Buenos días' : hour() < 19 ? 'Buenas tardes' : 'Buenas noches';
/** Respuestas rápidas locales para un mensaje recibido (mezcla reglas + tus respuestas cortas habituales). */
export function smartReplies(msg) {
  if (!msg || S.prefs?.ia?.replies === false) return [];
  const t = (msg.body || '').toLowerCase(); let r = [];
  if (msg.kind === 'image' || msg.kind === 'video' || msg.kind === 'gif' || msg.kind === 'sticker') r = ['¡Qué bacano! 😍', 'Jajaja 😂', '¡Está muy bueno!'];
  else if (msg.kind === 'document') r = ['Recibido, ya lo reviso', 'Gracias por el documento 🙌', '¿Para cuándo lo necesitas?'];
  else if (msg.kind === 'voice' || msg.kind === 'audio') r = ['Ya te escuché 👍', 'Listo, entendido', 'Ahora te respondo'];
  else if (msg.kind === 'location') r = ['Ya voy para allá', 'Listo, ya la vi', '¿Cuánto me demoro?'];
  else if (/\b(gracias|grax|thank)/.test(t)) r = ['Con gusto 🙌', 'A la orden', '¡No hay de qué!'];
  else if (/\b(hola|buenas|buenos d[ií]as|qu[eé] m[aá]s|quiubo|qu[eé] hubo|hey)\b/.test(t)) r = [saludo() + ' 👋', '¡Qué más! ¿Cómo vas?', '¡Hola! Todo bien, ¿y tú?'];
  else if (/c[oó]mo (est[aá]s|vas|te va|sigues|amaneciste)/.test(t)) r = ['Muy bien, ¿y tú?', 'Bien, gracias 🙌 ¿y tú qué tal?', 'Ahí vamos, ¿y tú?'];
  else if (/\b(d[oó]nde|ubicaci[oó]n|direcci[oó]n)\b/.test(t)) r = ['Te mando la ubicación', 'Ya casi llego', 'En la casa'];
  else if (/(cu[aá]ndo|a qu[eé] hora|qu[eé] d[ií]a)/.test(t)) r = ['Mañana', 'Más tarde te confirmo', '¿Te sirve a las 3?'];
  else if (detectReminder(msg.body || '')) r = ['Listo, ahí nos vemos', 'Dale, de una 👍', 'No puedo a esa hora, ¿otra?'];
  else if (/\b(feliz cumplea|felicidades|felicitaciones)/.test(t)) r = ['¡Muchas gracias! 🥳', 'Gracias, ¡un abrazo!', '❤️'];
  else if (/\b(te quiero|te amo|te extra[nñ]o)\b/.test(t)) r = ['Yo también ❤️', '¡Y yo a ti! 🥰', '❤️'];
  else if (/\b(perd[oó]n|disculpa|lo siento)\b/.test(t)) r = ['Tranquilo, no pasa nada', 'Fresco 🙌', 'No te preocupes'];
  else if (/[?¿]/.test(t)) r = ['Sí, claro', 'No, todavía no', 'Déjame miro y te digo'];
  else if (/\b(listo|ok|dale|vale|perfecto)\b/.test(t)) r = ['👍', '¡Perfecto!', 'Gracias'];
  else r = ['👍', 'Listo', 'Jajaja'];
  // Tus respuestas cortas más usadas, si encajan, suben al frente (personalización local)
  const mine = Object.entries(model().r).filter(([s, c]) => c >= 3 && !r.includes(s)).sort((a, b) => b[1] - a[1]).map(([s]) => s);
  if (mine.length && /\b(gracias|listo|ok|dale|vale|perfecto)\b|^[^?¿]{0,30}$/.test(t)) r = [r[0], mine[0], r[1]];
  return [...new Set(r)].slice(0, 3);
}

const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
/** Detecta una cita o compromiso con hora en el texto. Devuelve { at: Date, label } o null. */
export function detectReminder(text, base = new Date()) {
  if (!text || S.prefs?.ia?.reminders === false) return null;
  const t = text.toLowerCase().normalize('NFC');
  const tm = t.match(/\b(?:a las|a la|tipo|como a las|sobre las|antes de las|desde las)\s+(\d{1,2})(?:[:.h](\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?|am|pm|de la ma[nñ]ana|de la tarde|de la noche|del mediod[ií]a)?/);
  const dm = t.match(/\b(pasado ma[nñ]ana|ma[nñ]ana|hoy|esta noche|esta tarde|el (lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)|este (lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo))\b/);
  if (!tm) return null;
  let hh = +tm[1], mm = +(tm[2] || 0); if (hh > 23 || mm > 59) return null;
  const mer = tm[3] || '';
  const isMorningWord = dm && /^ma[nñ]ana$/.test(dm[1]) && /ma[nñ]ana a las/.test(t) === false;
  if (/p|tarde|noche/.test(mer) && hh < 12) hh += 12; else if (/a\.?\s?m|ma[nñ]ana/.test(mer) && hh === 12) hh = 0;
  else if (!mer && hh >= 1 && hh <= 6 && !isMorningWord) hh += 12; // "a las 3" en Colombia suele ser de la tarde
  if (/esta noche/.test(dm?.[1] || '') && hh < 12) hh += 12;
  const d = new Date(base); d.setSeconds(0, 0); d.setHours(hh, mm);
  let label = '';
  if (dm) {
    const w = dm[1];
    if (/pasado/.test(w)) { d.setDate(d.getDate() + 2); label = 'pasado mañana'; }
    else if (/^ma[nñ]ana$/.test(w)) { d.setDate(d.getDate() + 1); label = 'mañana'; }
    else if (/hoy|esta/.test(w)) { label = 'hoy'; }
    else { const name = (dm[2] || dm[3]).replace('mie', 'mié').replace('sab', 'sáb'); const idx = DAYS.findIndex(x => strip(x) === strip(name)); let add = (idx - d.getDay() + 7) % 7; if (add === 0 && d <= base) add = 7; d.setDate(d.getDate() + add); label = 'el ' + DAYS[idx]; }
  } else { if (d <= base) d.setDate(d.getDate() + 1); label = d.getDate() === base.getDate() ? 'hoy' : 'mañana'; }
  if (d <= base) return null;
  const hs = d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  return { at: d, label: label + ' ' + hs, when: label, time: hs };
}
