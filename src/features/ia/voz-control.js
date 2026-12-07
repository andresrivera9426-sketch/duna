// Controlador ÚNICO de voz de DUNA (IA DUNA y MATI). Ver README.md en esta carpeta.
// - Un solo canal: decir() cancela lo que esté sonando (o lo encola con {cola:true}); nunca dos voces a la vez.
// - Misma voz siempre: la voz elegida (mujer/hombre) con el mismo tono y velocidad, y el MISMO motor durante la sesión:
//   si la voz natural del servidor falla una vez (sin cupo, sin red, reproducción bloqueada), el resto de la sesión usa la del
//   teléfono (no se alternan voces entre respuestas). Cambiar la voz en Ajustes reinicia la elección.
// - Se calla sola: al grabar, al tocar una nota de voz, radio o video (foco de audio), al escribir en el chat de la IA,
//   al salir del chat de la IA y al ir a segundo plano. Nunca vuelve a sonar sola al regresar.
// - Sin repeticiones: el mismo texto pedido otra vez mientras suena (re-render, doble toque, reanudar) no se duplica.
import { S, savePrefs } from '../../services/state.js';
import { claim, release } from '../../shared/audiofocus.js';

export const VOCES = { mujer: { label: 'Mujer · cálida, carismática y empática', pitch: 1.05, rate: 1.0 }, hombre: { label: 'Hombre · cálido, carismático y empático', pitch: 0.92, rate: 1.0 } };
export const vozPref = () => (S.prefs.ia?.voz === 'hombre' ? 'hombre' : 'mujer');
export function setVoz(v) { S.prefs.ia = { ...(S.prefs.ia || {}), voz: v === 'hombre' ? 'hombre' : 'mujer' }; savePrefs(); stop('ajustes'); setMotor(null); }

// ----- Motor de la sesión: 'neural' (voz natural del servidor) o 'telefono' -----
const MKEY = 'duna-voz-motor';
const motorSes = () => { try { return sessionStorage.getItem(MKEY); } catch { return null; } };
function setMotor(m) { try { m ? sessionStorage.setItem(MKEY, m) : sessionStorage.removeItem(MKEY); } catch {} }
/** Fija la voz del teléfono para el resto de la sesión (p. ej. si la voz natural no llegó con la respuesta). */
export const usarTelefono = () => setMotor('telefono');
export const reiniciarMotor = () => setMotor(null);
export const motor = () => (S.prefs.ia?.vozNeural === false || motorSes() === 'telefono' || navigator.onLine === false) ? 'telefono' : 'neural';

let token = 0, audio = null, btn = null, curText = '', curOwner = null, startedAt = 0;
const fila = []; // cola de frases pendientes ({ text, opts, resolve })
const listeners = new Set();
const cache = new Map(); // texto+voz → audio (solo en memoria)
export const speakingNow = () => !!(audio && !audio.paused) || natOn || (typeof speechSynthesis !== 'undefined' && speechSynthesis.speaking) || busy;
let busy = false, natOn = false;
export function onState(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const notify = () => listeners.forEach(f => { try { f(speakingNow(), curOwner); } catch {} });
export const ahora = () => ({ hablando: speakingNow(), texto: curText, dueño: curOwner, motor: motor(), cola: fila.length });
const limpiar = t => String(t || '').replace(/```[\s\S]*?```/g, ' ').replace(/[*_~`#>•|]/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').replace(/\s+/g, ' ').trim().slice(0, 1500);

/** Calla todo (voz actual y cola). */
export function stop(motivo = '') {
  token++; busy = false;
  while (fila.length) fila.shift().resolve(false);
  if (audio) { audio.onended = audio.onpause = audio.onerror = null; try { audio.pause(); } catch {} audio.src = ''; audio = null; }
  try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); } catch {}
  if (nat || natOn) nat?.Duna.stopSpeak().catch(() => {});
  natOn = false;
  if (btn) { btn.classList.remove('on', 'busy'); btn = null; }
  curText = ''; curOwner = null; release('voz'); notify();
  if (motivo) log('stop:' + motivo);
}
const logs = []; function log(x) { logs.push(Date.now() % 1e6 + ' ' + x); if (logs.length > 40) logs.shift(); }
export const registro = () => logs.slice();

/**
 * Dice un texto con la voz de la IA. Devuelve una promesa que se resuelve true al terminar (false si se interrumpe).
 * opts: { boton, dueño = 'ia', cola = false, prioridad = 'normal'|'baja', onEnd }
 *  - boton: el botón 🔊 (tocarlo otra vez mientras suena = parar).
 *  - cola: true añade al final sin cortar lo actual (para leer por frases mientras llega la respuesta).
 *  - prioridad 'baja' (p. ej. saludo): no suena si ya hay algo sonando.
 */
export function decir(text, opts = {}) {
  const { boton = null, cola = false, prioridad = 'normal' } = opts;
  const clean = limpiar(text); if (!clean) return Promise.resolve(false);
  if (boton && btn === boton) { stop('mismo botón'); return Promise.resolve(false); }
  if (prioridad === 'baja' && speakingNow()) return Promise.resolve(false);
  // sin repeticiones: el mismo texto ya está sonando (o empezó hace < 2 s) → no se duplica
  if (!cola && clean === curText && speakingNow()) { log('dup'); return Promise.resolve(false); }
  if (cola && speakingNow()) return new Promise(resolve => fila.push({ text: clean, opts, resolve }));
  stop();
  return new Promise(resolve => run(clean, opts, resolve));
}
async function run(clean, opts, resolve) {
  const my = ++token; btn = opts.boton || null; curText = clean; curOwner = opts.dueño || 'ia'; startedAt = Date.now(); busy = true;
  claim('voz', () => stop('foco')); log('say ' + curOwner + ' ' + motor());
  btn?.classList.add('busy'); notify();
  const fin = ok => {
    if (my !== token) return; busy = false; natOn = false; audio = null; btn?.classList.remove('on', 'busy'); btn = null; opts.onEnd?.(); resolve(ok);
    const next = fila.shift();
    if (next) run(next.text, next.opts, next.resolve); else { curText = ''; curOwner = null; release('voz'); notify(); }
  };
  const v = vozPref(), key = v + '|' + clean;
  let src = opts.audio ? 'data:' + opts.audio.m + ';base64,' + opts.audio.d : cache.get(key);
  if (!src && motor() === 'neural') {
    try { const { askIA } = await import('./ia.js'); const r = await askIA('tts', { text: clean, voice: v }, { timeout: 15000 }); if (my !== token) return; src = 'data:' + r.audio.m + ';base64,' + r.audio.d; }
    catch (e) { if (my !== token) return; setMotor('telefono'); log('neural→telefono ' + (e?.message || '')); }
  }
  if (my !== token) return;
  if (src) {
    cache.set(key, src); if (cache.size > 12) cache.delete(cache.keys().next().value);
    const a = new Audio(src); audio = a; btn?.classList.remove('busy'); btn?.classList.add('on');
    a.onended = () => fin(true);
    a.onerror = () => { if (my === token) { setMotor('telefono'); audio = null; telefono(clean, my, fin); } };
    try { await a.play(); notify(); } catch { if (my === token) { setMotor('telefono'); audio = null; telefono(clean, my, fin); } }
    return;
  }
  telefono(clean, my, fin);
}

// ----- Voz del teléfono: una voz fija (voiceURI guardado), frases en cola, nunca en paralelo -----
function voices() { try { return speechSynthesis.getVoices() || []; } catch { return []; } }
const FEM = /(female|mujer|paulina|monica|mónica|helena|laura|sabina|lucia|lucía|elvira|dalia|salome|salomé|paloma|francisca|camila|valentina|ximena|es-us-sfb|es-es-x-eee|#female)/i;
const MAS = /(male|hombre|jorge|diego|pablo|alvaro|álvaro|raul|raúl|gonzalo|juan|carlos|enrique|tomas|tomás|es-us-sfd|es-es-x-eed|#male)/i;
const ORDEN = ['es-CO', 'es-419', 'es-US', 'es-MX', 'es-ES'];
export function pickVoice(v = vozPref()) {
  const all = voices().filter(x => /^es([-_]|$)/i.test(x.lang)); if (!all.length) return null;
  const saved = S.prefs.ia?.['voiceURI_' + v]; const keep = saved && all.find(x => x.voiceURI === saved); if (keep) return keep;
  const rank = x => { const l = x.lang.replace('_', '-'); const i = ORDEN.findIndex(o => l.toLowerCase() === o.toLowerCase()); return (i < 0 ? 9 : i) * 10 + ((v === 'hombre' ? MAS : FEM).test(x.name + ' ' + x.voiceURI) && !(v === 'mujer' && /\bmale\b/i.test(x.name)) ? 0 : 5) + (x.localService ? 0 : 1); };
  const best = all.slice().sort((a, b) => rank(a) - rank(b))[0];
  if (best) { S.prefs.ia = { ...(S.prefs.ia || {}), ['voiceURI_' + v]: best.voiceURI }; savePrefs(); }
  return best;
}
// App Android (WebView sin speechSynthesis): TextToSpeech nativo de DunaNative (APK 1.0.10+), voz fija por nombre, QUEUE_FLUSH
let nat = null, natTried = false, natSub = null; const natEnd = new Map();
async function native() {
  if (natTried) return nat; natTried = true;
  if (!document.documentElement.classList.contains('native')) return null;
  try { const N = await import('../../services/native.js'); const i = await N.nativeInfo(); if (i?.tts) nat = { Duna: N.Duna }; } catch {}
  // UN solo oyente para todas las lecturas (antes se añadía uno por lectura)
  if (nat && !natSub) try { natSub = await nat.Duna.addListener('tts', e => { const f = natEnd.get(e.id); if (!f) return; if (e.state === 'start') { natOn = true; btn?.classList.add('on'); notify(); } if (/done|error|stop/.test(e.state)) { natEnd.delete(e.id); f(e.state); } }); } catch {}
  return nat;
}
const NAT_FEM = /(esc|sfb|eea|eec|eee|esa|female)/i, NAT_MAS = /(esd|esf|eed|eef|esb|male)/i;
async function nativeSpeak(text, my, fin) {
  const { Duna } = nat; const v = vozPref(), cfg = VOCES[v];
  let name = S.prefs.ia?.['natVoice_' + v];
  if (!name) {
    const { voices: vs = [] } = await Duna.ttsVoices().catch(() => ({}));
    const rank = x => { const i = ORDEN.findIndex(o => o.toLowerCase() === x.lang.toLowerCase()); return (i < 0 ? 9 : i) * 10 + ((v === 'hombre' ? NAT_MAS : NAT_FEM).test(x.name.split('-x-')[1] || x.name) ? 0 : 5) + (x.local ? 0 : 1) + (x.installed === false ? 3 : 0); };
    name = vs.slice().sort((a, b) => rank(a) - rank(b))[0]?.name || null;
    if (name) { S.prefs.ia = { ...(S.prefs.ia || {}), ['natVoice_' + v]: name }; savePrefs(); }
  }
  if (my !== token) return;
  const id = 'ia' + my;
  natEnd.set(id, st => { if (st !== 'stop') fin(st === 'done'); });
  try { await Duna.speak({ text, voice: name, lang: 'es-CO', pitch: cfg.pitch, rate: cfg.rate, id }); } catch { natEnd.delete(id); fin(false); }
}
async function telefono(text, my, fin) {
  if (await native()) { if (my === token) nativeSpeak(text, my, fin); return; }
  if (typeof speechSynthesis === 'undefined') { import('../../shared/ui.js').then(u => u.toast('La voz de IA DUNA no está disponible en este momento. Actualiza la app para usar la voz del teléfono.', 4500)); fin(false); return; }
  const go = () => {
    if (my !== token) return;
    const voice = pickVoice(), cfg = VOCES[vozPref()];
    const parts = text.match(/[^.!?¿¡;:]+[.!?;:]*\s*/g)?.reduce((acc, s) => { const l = acc[acc.length - 1]; if (l && (l + s).length < 220) acc[acc.length - 1] = l + s; else acc.push(s); return acc; }, []) || [text];
    speechSynthesis.cancel(); btn?.classList.remove('busy'); btn?.classList.add('on'); notify();
    let i = 0;
    const next = () => {
      if (my !== token) return;
      if (i >= parts.length) return fin(true);
      const u = new SpeechSynthesisUtterance(parts[i++].trim());
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'es-CO';
      u.rate = cfg.rate; u.pitch = cfg.pitch;
      u.onend = next; u.onerror = e => { if (e.error !== 'interrupted' && e.error !== 'canceled') next(); };
      speechSynthesis.speak(u);
    };
    next();
  };
  if (voices().length) go(); else { let done = false; const f = () => { if (done) return; done = true; go(); }; try { speechSynthesis.addEventListener('voiceschanged', f, { once: true }); } catch {} setTimeout(f, 700); }
}

/**
 * Prepara (sin sonar) la voz natural de un texto que se va a decir enseguida, p. ej. la 2.ª parte de una respuesta en streaming
 * mientras suena la 1.ª (modo llamada de MATI). Queda en la misma caché de este controlador: sigue habiendo un solo camino de voz.
 */
export async function precargar(text) {
  const clean = limpiar(text); if (!clean || motor() !== 'neural') return false;
  const key = vozPref() + '|' + clean; if (cache.has(key)) return true;
  try { const { askIA } = await import('./ia.js'); const r = await askIA('tts', { text: clean, voice: vozPref() }, { timeout: 15000 }); if (r?.audio?.d) { cache.set(key, 'data:' + r.audio.m + ';base64,' + r.audio.d); if (cache.size > 12) cache.delete(cache.keys().next().value); return true; } } catch {}
  return false;
}
/** Calla la voz cuando la persona escribe o habla en este campo (interrumpir al tomar el turno). */
export function interrumpirAlEscribir(el) {
  if (!el || el._vozInt) return; el._vozInt = 1;
  el.addEventListener('input', () => { if (speakingNow() && el.value.trim()) stop('escribe'); });
}
// Compatibilidad: API anterior de voz.js
export function speak(text, btnEl, { onEnd } = {}) { return decir(text, { boton: btnEl, onEnd }); }

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop('segundo plano'); });
  addEventListener('duna:media', () => stop('media'));
  addEventListener('duna:rec', () => stop('graba'));
  addEventListener('hashchange', () => { if (curOwner === 'ia' && location.hash !== '#/c/ia-duna' && !document.querySelector('.reader')) stop('sale del chat'); });
  (window.__duna ||= {}).voz = { ahora, registro, stop, decir };
}
