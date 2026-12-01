// Voz de IA DUNA: UNA sola voz a la vez. Reproductor único con cola de un elemento: cada nueva lectura cancela la
// anterior (audio, petición en curso y síntesis del teléfono). Se detiene al grabar, al salir del chat de IA DUNA y
// al ir a segundo plano. Voz neural del servidor (mujer cálida predeterminada u hombre, misma voz siempre); si no hay
// cupo o conexión, usa la voz del teléfono fijada por voiceURI (es-CO → es-US/es-419 → es-MX → es-ES) en un solo hilo.
import { S, savePrefs } from '../../services/state.js';

export const VOCES = { mujer: { label: 'Mujer · cálida, carismática y empática', pitch: 1.05, rate: 1.0 }, hombre: { label: 'Hombre · cálido, carismático y empático', pitch: 0.92, rate: 1.0 } };
export const vozPref = () => (S.prefs.ia?.voz === 'hombre' ? 'hombre' : 'mujer');
export function setVoz(v) { S.prefs.ia = { ...(S.prefs.ia || {}), voz: v === 'hombre' ? 'hombre' : 'mujer' }; savePrefs(); stop(); }

let neuralOff = 0, token = 0, audio = null, btn = null, listeners = new Set();
const cache = new Map(); // texto+voz → audio (solo en memoria; evita volver a gastar cupo al repetir)
export const speakingNow = () => !!(audio && !audio.paused) || (typeof speechSynthesis !== 'undefined' && speechSynthesis.speaking);
export function onState(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const notify = () => listeners.forEach(f => { try { f(speakingNow()); } catch {} });

/** Detiene cualquier voz en curso (y descarta respuestas que lleguen tarde). */
export function stop() {
  token++;
  if (audio) { audio.onended = audio.onpause = audio.onerror = null; try { audio.pause(); } catch {} audio.src = ''; audio = null; }
  try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); } catch {}
  if (nat) nat.Duna.stopSpeak().catch(() => {});
  if (btn) { btn.classList.remove('on', 'busy'); btn = null; }
  notify();
}

/** Lee un texto. Si ese mismo botón ya está sonando, lo detiene (tocar otra vez = parar). */
export async function speak(text, btnEl, { onEnd } = {}) {
  const same = btnEl && btn === btnEl;
  stop(); if (same) return;
  const my = ++token; btn = btnEl || null;
  const clean = String(text || '').replace(/```[\s\S]*?```/g, ' ').replace(/[*_~`#>•|]/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/\p{Extended_Pictographic}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 1500);
  if (!clean) return;
  btn?.classList.add('busy');
  const v = vozPref(), key = v + '|' + clean;
  let src = cache.get(key);
  if (!src && navigator.onLine !== false && S.prefs.ia?.vozNeural !== false && Date.now() > neuralOff) {
    try { const { askIA } = await import('./ia.js'); const r = await askIA('tts', { text: clean, voice: v }); if (my !== token) return; src = 'data:' + r.audio.m + ';base64,' + r.audio.d; cache.set(key, src); if (cache.size > 12) cache.delete(cache.keys().next().value); }
    catch { if (my !== token) return; neuralOff = Date.now() + 15 * 60e3; } // sin cupo: 15 min con la voz del teléfono (no alternar voces)
  }
  if (my !== token) return;
  btn?.classList.remove('busy');
  const end = () => { if (my !== token) return; if (btn) btn.classList.remove('on'); btn = null; audio = null; notify(); onEnd?.(); };
  if (src) {
    const a = new Audio(src); audio = a; btn?.classList.add('on');
    a.onended = end; a.onerror = () => { if (my === token) { audio = null; deviceSpeak(clean, my, end); } };
    try { await a.play(); notify(); } catch { if (my === token) { audio = null; deviceSpeak(clean, my, end); } }
    return;
  }
  deviceSpeak(clean, my, end);
}

// ----- Voz del teléfono (gratis, sin conexión): una voz fija y frases en cola, nunca en paralelo -----
function voices() { try { return speechSynthesis.getVoices() || []; } catch { return []; } }
const FEM = /(female|mujer|paulina|monica|mónica|helena|laura|sabina|lucia|lucía|elvira|dalia|salome|salomé|paloma|francisca|camila|valentina|ximena|es-us-sfb|es-es-x-eee|#female)/i;
const MAS = /(male|hombre|jorge|diego|pablo|alvaro|álvaro|raul|raúl|gonzalo|jorge|juan|carlos|enrique|tomas|tomás|es-us-sfd|es-es-x-eed|#male)/i;
export function pickVoice(v = vozPref()) {
  const all = voices().filter(x => /^es([-_]|$)/i.test(x.lang)); if (!all.length) return null;
  const saved = S.prefs.ia?.['voiceURI_' + v]; const keep = saved && all.find(x => x.voiceURI === saved); if (keep) return keep;
  const order = ['es-CO', 'es-US', 'es-419', 'es-MX', 'es-ES'];
  const rank = x => { const l = x.lang.replace('_', '-'); const i = order.findIndex(o => l.toLowerCase() === o.toLowerCase()); return (i < 0 ? 9 : i) * 10 + ((v === 'hombre' ? MAS : FEM).test(x.name + ' ' + x.voiceURI) && !(v === 'mujer' && /\bmale\b/i.test(x.name)) ? 0 : 5) + (x.localService ? 0 : 1); };
  const best = all.slice().sort((a, b) => rank(a) - rank(b))[0];
  if (best) { S.prefs.ia = { ...(S.prefs.ia || {}), ['voiceURI_' + v]: best.voiceURI }; savePrefs(); }
  return best;
}
// En la app Android (WebView sin speechSynthesis): TextToSpeech nativo de DunaNative (APK 1.0.10+), voz fija por nombre
let nat = null, natTried = false;
async function native() {
  if (natTried) return nat; natTried = true;
  if (!document.documentElement.classList.contains('native')) return null;
  try { const N = await import('../../services/native.js'); const i = await N.nativeInfo(); if (i?.tts) nat = { Duna: N.Duna }; } catch {}
  return nat;
}
const NAT_FEM = /(esc|sfb|eea|eec|eee|esa|female)/i, NAT_MAS = /(esd|esf|eed|eef|esb|male)/i;
async function nativeSpeak(text, my, end) {
  const { Duna } = nat; const v = vozPref(), cfg = VOCES[v];
  let name = S.prefs.ia?.['natVoice_' + v];
  if (!name) {
    const { voices = [] } = await Duna.ttsVoices().catch(() => ({}));
    const order = ['es-CO', 'es-US', 'es-419', 'es-MX', 'es-ES'];
    const rank = x => { const i = order.findIndex(o => o.toLowerCase() === x.lang.toLowerCase()); return (i < 0 ? 9 : i) * 10 + ((v === 'hombre' ? NAT_MAS : NAT_FEM).test(x.name.split('-x-')[1] || x.name) ? 0 : 5) + (x.local ? 0 : 1) + (x.installed === false ? 3 : 0); };
    name = voices.slice().sort((a, b) => rank(a) - rank(b))[0]?.name || null;
    if (name) { S.prefs.ia = { ...(S.prefs.ia || {}), ['natVoice_' + v]: name }; savePrefs(); }
  }
  if (my !== token) return;
  const id = 'ia' + my; let h = null;
  h = await Duna.addListener('tts', e => { if (e.id !== id) return; if (e.state === 'start') { btn?.classList.add('on'); notify(); } if (/done|error|stop/.test(e.state)) { h?.remove?.(); if (e.state !== 'stop') end(); } });
  try { await Duna.speak({ text, voice: name, lang: 'es-CO', pitch: cfg.pitch, rate: cfg.rate, id }); } catch { h?.remove?.(); end(); }
}
async function deviceSpeak(text, my, end) {
  if (await native()) { if (my === token) nativeSpeak(text, my, end); return; }
  if (typeof speechSynthesis === 'undefined') { import('../../shared/ui.js').then(u => u.toast('La voz de IA DUNA no está disponible en este momento (sin cupo de voz y sin voz del teléfono). Actualiza la app para usar la voz del teléfono.', 4500)); end(); return; }
  const go = () => {
    if (my !== token) return;
    const voice = pickVoice(), cfg = VOCES[vozPref()];
    const parts = text.match(/[^.!?¿¡;:]+[.!?;:]*\s*/g)?.reduce((acc, s) => { const l = acc[acc.length - 1]; if (l && (l + s).length < 220) acc[acc.length - 1] = l + s; else acc.push(s); return acc; }, []) || [text];
    speechSynthesis.cancel(); btn?.classList.add('on'); notify();
    let i = 0;
    const next = () => {
      if (my !== token) return;
      if (i >= parts.length) return end();
      const u = new SpeechSynthesisUtterance(parts[i++].trim());
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'es-CO';
      u.rate = cfg.rate; u.pitch = cfg.pitch;
      u.onend = next; u.onerror = e => { if (e.error !== 'interrupted' && e.error !== 'canceled') next(); };
      speechSynthesis.speak(u); // una sola frase en cola a la vez: la siguiente empieza cuando termina esta
    };
    next();
  };
  if (voices().length) go(); else { let done = false; const f = () => { if (done) return; done = true; go(); }; try { speechSynthesis.addEventListener('voiceschanged', f, { once: true }); } catch {} setTimeout(f, 700); }
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  addEventListener('duna:media', () => stop()); // abrir un video o audio detiene la voz
  addEventListener('duna:rec', () => stop());   // empezar a grabar detiene la voz
}
// Salir del chat de IA DUNA (o de la app) detiene la voz
if (typeof window !== 'undefined') addEventListener('hashchange', () => { if (location.hash !== "#/c/ia-duna" && !document.querySelector('.reader')) stop(); });
