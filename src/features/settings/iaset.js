// Ajustes › IA DUNA: voz (una sola voz, mujer u hombre), escritura predictiva, respuestas sugeridas, recordatorios y privacidad.
import { S, savePrefs } from '../../services/state.js';
import { h, sheet, toast, confirmDialog } from '../../shared/ui.js';
const get = (k, d = true) => (S.prefs.ia?.[k] ?? d);
const set = (k, v) => { S.prefs.ia = { ...(S.prefs.ia || {}), [k]: v }; savePrefs(); };
const sw = (k, label, id, d = true) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', id, checked: get(k, d) !== false, onchange: e => set(k, e.target.checked) }), h('span', null, label));
export async function iaSettings() {
  const V = await import('../ia/voz.js'); const P = await import('../ia/predict.js');
  const SAMPLE = '¡Hola! Soy IA DUNA. Cuéntame, ¿en qué te ayudo hoy?';
  const voz = V.vozPref();
  const vrow = (v) => h('div', { class: 'voz-row' },
    h('label', { class: 'radio grow' }, h('input', { type: 'radio', name: 'ia-voz', id: 'voz-' + v, value: v, checked: voz === v, onchange: () => { V.setVoz(v); } }), h('span', null, V.VOCES[v].label + (v === 'mujer' ? ' (predeterminada)' : ''))),
    h('button', { class: 'btn ghost sm', id: 'probar-' + v, type: 'button', onclick: async e => { const b = e.currentTarget; if (V.vozPref() !== v) { V.setVoz(v); document.getElementById('voz-' + v).checked = true; } const { speak } = await import('../ia/ia.js'); speak(SAMPLE, b); } }, '▶ Probar'));
  const st = P.stats();
  const learned = h('p', { class: 'fine', id: 'ia-learned' }, `Aprendido en este teléfono: ${st.words} palabras, ${st.pairs} combinaciones, ${st.msgs} mensajes tuyos.`);
  const s = sheet('IA DUNA', h('div', { class: 'form ia-set' },
    h('h4', null, '🔊 Voz'),
    vrow('mujer'), vrow('hombre'),
    sw('autoVoz', 'Si le pregunto por voz, IA DUNA responde hablando (respuestas breves)', 'ia-autovoz'),
    sw('vozNeural', 'Voz natural de IA DUNA (usa tu cupo de IA; sin cupo o sin conexión usa la voz del teléfono)', 'ia-neural'),
    h('p', { class: 'fine' }, 'Siempre suena una sola voz: una lectura nueva, grabar una nota de voz, abrir un video o salir del chat detiene la anterior.'),
    h('h4', null, '⌨️ Al escribir'),
    sw('predict', 'Texto predictivo (aprende cómo escribes, en este teléfono)', 'ia-predict'),
    sw('replies', 'Respuestas sugeridas', 'ia-replies'),
    sw('reminders', 'Detectar recordatorios en los chats ("mañana a las 3")', 'ia-reminders'),
    learned,
    h('button', { class: 'btn ghost', id: 'ia-forget', onclick: async () => { if (!(await confirmDialog('¿Borrar todo lo que IA DUNA aprendió de tu forma de escribir en este teléfono?', 'Borrar', true))) return; P.forget(); learned.textContent = 'Aprendido en este teléfono: nada todavía.'; toast('Listo: se borró lo aprendido'); } }, '🧹 Borrar lo aprendido'),
    h('h4', null, '🔒 Privacidad'),
    h('p', { class: 'fine' }, 'La predicción, las respuestas sugeridas y los recordatorios funcionan en tu teléfono: lo que aprende no sale de aquí. Solo cuando tú pides algo a IA DUNA (preguntar, resumir, traducir, escuchar en voz) el texto necesario se envía al servidor de DUNA para responderte, sin guardarse allí. Puedes apagar cada función cuando quieras.')), { wide: true });
  return s;
}
