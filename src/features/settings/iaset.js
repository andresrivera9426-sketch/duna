// Ajustes › IA DUNA: voz (una sola voz, mujer u hombre), escritura predictiva, respuestas sugeridas, recordatorios y privacidad.
import { S, savePrefs } from '../../services/state.js';
import { h, sheet, toast, confirmDialog } from '../../shared/ui.js';
const get = (k, d = true) => (S.prefs.ia?.[k] ?? d);
const set = (k, v) => { S.prefs.ia = { ...(S.prefs.ia || {}), [k]: v }; savePrefs(); };
const sw = (k, label, id, d = true) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', id, checked: get(k, d) !== false, onchange: e => set(k, e.target.checked) }), h('span', null, label));
export async function iaSettings() {
  const V = await import('../ia/voz-control.js'); const P = await import('../ia/predict.js'); const R = await import('../ia/routine.js');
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
    h('label', { class: 'switch' }, h('input', { type: 'checkbox', id: 'ia-neural', checked: get('vozNeural') !== false, onchange: e => { set('vozNeural', e.target.checked); V.reiniciarMotor(); V.stop(); } }), h('span', null, 'Voz natural de IA DUNA (usa tu cupo de IA; sin cupo o sin conexión usa la voz del teléfono)')),
    h('p', { class: 'fine' }, 'Siempre suena una sola voz, y la misma durante toda la sesión: si la voz natural no está disponible, IA DUNA sigue con la voz del teléfono hasta que cierres la app (no cambia de voz entre respuestas). Se calla sola al escribirle, grabar una nota de voz, tocar una nota de voz, la radio o un video, y al salir del chat.'),
    h('h4', null, '✨ Saludo de IA DUNA'),
    sw('holo', 'Saludo holograma: IA DUNA te saluda cada vez que abres DUNA (con tu nombre y según sea mañana, tarde o noche)', 'ia-holo'),
    h('label', { class: 'switch' }, h('input', { type: 'checkbox', id: 'ia-holovoz', checked: get('holoVoz', false) === true, onchange: e => set('holoVoz', e.target.checked) }), h('span', null, 'Saludo con voz (usa la voz que elegiste; apagado por defecto)')),
    h('p', { class: 'fine' }, 'Dura unos 4 segundos, se cierra solo o al tocarlo y no bloquea nada. Sale al abrir DUNA y al volver a ella si estuviste fuera 5 minutos o más (no en cambios rápidos de app). Lleva un sonido suave si los sonidos de DUNA están activos y no estás en Modo descanso. Se calcula en tu teléfono con tu nombre, tus recordatorios y chats sin leer.'),
    h('button', { class: 'btn ghost', id: 'ia-holo-prev', type: 'button', onclick: async () => { const m = await import('../ia/holograma.js'); document.querySelector('.sheet-wrap')?.remove(); setTimeout(() => m.show(new Date(), { preview: true }), 250); } }, '▶ Ver el saludo ahora'),
    h('h4', null, '⌨️ Al escribir'),
    h('label', { class: 'switch' }, h('input', { type: 'checkbox', id: 'ia-autofix', checked: get('autofix') !== false, onchange: async e => { set('autofix', e.target.checked); if (e.target.checked && !S.prefs.iaOk2) { const { iaConsent } = await import('../ia/ia.js'); await iaConsent(); } } }), h('span', null, 'Autocorrección con IA DUNA: corrige ortografía, tildes y puntuación de lo que envías, automáticamente')),
    h('p', { class: 'fine' }, 'Conserva tu forma de hablar, emojis, @menciones y enlaces. Si IA DUNA no alcanza a responder, se envía tu texto tal cual. Los mensajes corregidos llevan «✨ corregido»: tócalo para ver tu original o restaurarlo. En chats cifrados de extremo a extremo la IA solo corrige si ya aceptaste el uso de IA DUNA (el texto sale del cifrado solo para esa corrección); si no, solo se corrigen tildes comunes en tu teléfono.'),
    sw('predict', 'Texto predictivo (aprende cómo escribes, en este teléfono)', 'ia-predict'),
    sw('replies', 'Respuestas sugeridas', 'ia-replies'),
    sw('reminders', 'Detectar recordatorios en los chats ("mañana a las 3")', 'ia-reminders'),
    learned,
    h('button', { class: 'btn ghost', id: 'ia-forget', onclick: async () => { if (!(await confirmDialog('¿Borrar todo lo que IA DUNA aprendió en este teléfono (tu forma de escribir y tu rutina)?', 'Borrar', true))) return; P.forget(); R.forgetRoutine(); const rl = document.getElementById('ia-routine-line'); if (rl) rl.replaceWith(routineLine(R)); learned.textContent = 'Aprendido en este teléfono: nada todavía.'; toast('Listo: se borró lo aprendido'); } }, '🧹 Borrar lo aprendido'),
    h('h4', null, '🧠 Lo que IA DUNA recuerda de ti'),
    memLine(),
    h('p', { class: 'fine' }, 'Para seguir el hilo, IA DUNA guarda en este teléfono un resumen corto de la conversación y unos pocos datos que tú le cuentas (por ejemplo, cómo quieres que te diga o tus gustos). Nunca guarda contraseñas, documentos ni cuentas. Se envían con cada pregunta para responderte, sin quedar en el servidor.'),
    h('h4', null, '☀️ Tu día'),
    sw('morning', 'Tarjeta de la mañana: clima, recordatorios de hoy, chats sin leer y titulares', 'ia-morning'),
    sw('activities', 'Sugerir una actividad según el clima', 'ia-activities'),
    sw('routine', 'Aprender mi rutina (a qué horas uso DUNA) para proponer el Modo descanso', 'ia-routine'),
    routineLine(R),
    h('h4', null, '🔒 Privacidad'),
    h('p', { class: 'fine' }, 'La predicción, las respuestas sugeridas y los recordatorios funcionan en tu teléfono: lo que aprende no sale de aquí. Solo cuando tú pides algo a IA DUNA (preguntar, resumir, traducir, escuchar en voz) el texto necesario se envía al servidor de DUNA para responderte, sin guardarse allí. Puedes apagar cada función cuando quieras.')), { wide: true });
  return s;
}

function memLine() {
  const box = h('div', { id: 'ia-mem' }, h('p', { class: 'fine' }, 'Cargando…'));
  import('../ia/conversacion.js').then(async C => {
    const m = await C.memoria('ia'); box.innerHTML = '';
    if (!m.length) { box.append(h('p', { class: 'fine', id: 'ia-mem-empty' }, 'Todavía nada: lo irá aprendiendo mientras conversan.')); return; }
    box.append(h('ul', { class: 'ia-list', id: 'ia-mem-list' }, m.map(x => h('li', null, x))),
      h('button', { class: 'btn ghost', id: 'ia-mem-forget', type: 'button', onclick: async () => { if (!(await confirmDialog('¿Olvidar lo que IA DUNA recuerda de ti y el resumen de la conversación?', 'Olvidar', true))) return; await C.olvidar('ia-duna', 'ia'); box.innerHTML = ''; box.append(h('p', { class: 'fine' }, 'Listo: IA DUNA ya no recuerda esos datos.')); toast('Memoria de IA DUNA borrada'); } }, '🧹 Olvidar lo que recuerda'));
  }).catch(() => { box.innerHTML = ''; });
  return box;
}
function routineLine(R) {
  const L = R.learned(); const sug = R.restSuggestion(L);
  if (!sug) return h('p', { class: 'fine', id: 'ia-routine-line' }, `Rutina: IA DUNA aún está aprendiendo (${L.days} de 3 días con uso suficiente).`);
  return h('p', { class: 'fine', id: 'ia-routine-line' }, `Rutina aprendida (${L.days} días): sueles empezar hacia las ${R.fmtMin(L.wake)} y dejar DUNA hacia las ${R.fmtMin(L.sleep)} · `,
    h('button', { class: 'linkish', id: 'ia-routine-propose', type: 'button', onclick: () => import('./notifdiag.js').then(m => m.quietSheet(sug)) }, `Proponer Modo descanso ${R.fmtMin(sug.start)}–${R.fmtMin(sug.end)}`));
}
