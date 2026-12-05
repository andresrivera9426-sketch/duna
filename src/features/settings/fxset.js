// Ajustes › Efectos y stickers: efectos de pantalla, sonidos, vibración, reducir movimiento, volumen y prueba de cada efecto.
import { h, sheet } from '../../shared/ui.js';
import { fxPrefs, setFx, reduced, EFFECTS, can18 } from '../fx/prefs.js';
import { playFx } from '../fx/trigger.js';
export function fxSheet() {
  const p0 = () => fxPrefs();
  const sw = (k, label, id, inv = false) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', id, checked: inv ? !!p0()[k] : p0()[k] !== false, onchange: e => { setFx({ [k]: e.target.checked }); note(); } }), h('span', null, label));
  const reduce = h('label', { class: 'switch' }, h('input', { type: 'checkbox', id: 'fx-reduce', checked: reduced(), onchange: e => { setFx({ reduce: e.target.checked }); note(); } }), h('span', null, 'Reducir movimiento (sin efectos de pantalla ni stickers moviéndose)'));
  const vol = h('input', { type: 'range', id: 'fx-vol', min: 0, max: 100, value: Math.round(p0().vol * 100), 'aria-label': 'Volumen de los efectos', oninput: e => setFx({ vol: e.target.value / 100 }) });
  const nat = !!window.Capacitor?.isNativePlatform?.();
  const status = h('p', { class: 'fine', id: 'fx-status' });
  const note = () => { const p = p0(); status.textContent = !p.on ? 'Los efectos están apagados: los mensajes con efecto se ven como siempre.' : reduced() ? 'Reducir movimiento activo: no verás animaciones; el sonido y la vibración siguen según tus interruptores.' : 'Efectos activos.'; };
  const tests = h('div', { class: 'fxp-grid fxs-test' }, EFFECTS.map(e => h('button', { class: 'fxp-it', type: 'button', dataset: { fx: e.id }, onclick: () => playFx(e.id, { from: 'preview' }) }, h('span', { class: 'fxp-ic' }, e.icon), h('small', null, e.label))));
  const s = sheet('Efectos y stickers', h('div', { class: 'form fx-set' },
    h('p', { class: 'fine' }, 'Algunos stickers y mensajes (🎉 ❤️ 🔥, «feliz cumpleaños», o los que eliges con «Enviar con efecto») lanzan un efecto en pantalla completa. Se ve una sola vez, dura pocos segundos y se detiene solo.'),
    sw('on', 'Efectos de pantalla', 'fx-on'),
    sw('auto', 'Efectos automáticos por palabras y emojis (🎉 ❤️ 🔥, «feliz cumpleaños»…) al enviar', 'fx-auto'),
    sw('snd', 'Sonidos de los efectos', 'fx-snd'),
    h('label', { class: 'fx-vol' }, h('span', null, 'Volumen (bajo por defecto)'), vol),
    sw('vib', nat ? 'Vibración' : 'Vibración (solo en teléfonos Android)', 'fx-vib'),
    sw('anim', 'Stickers animados (si se apaga, se ven quietos)', 'fx-anim'),
    h('label', { class: 'switch' }, h('input', { type: 'checkbox', id: 'fx-18', checked: can18(), onchange: async e => { const el = e.target; if (el.checked) { const { ask18 } = await import('../fx/age18.js'); if (!(await ask18())) el.checked = false; } else setFx({ show18: false }); note(); } }), h('span', null, '🔞 Mostrar stickers +18 (humor adulto: alcohol, cigarro, groserías suaves y picardía)')),
    reduce, status,
    h('h4', null, 'Probar un efecto'), tests,
    h('h4', null, 'ℹ️ Detalles'),
    h('ul', { class: 'fine yt-notes' },
      h('li', null, 'Los sonidos se generan en tu teléfono (sin descargas) y se callan durante llamadas. En iPhone respetan el interruptor de silencio; en Android usan el volumen multimedia.'),
      h('li', null, 'La vibración funciona en Android; el iPhone no permite vibrar desde la app de DUNA por ahora.'),
      h('li', null, 'Quien tenga una versión anterior de DUNA ve tu sticker como el emoji equivalente y tu mensaje normal, sin efecto.'))));
  note(); return s;
}
