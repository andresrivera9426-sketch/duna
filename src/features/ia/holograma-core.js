// Saludo holograma de IA DUNA · lógica pura (sin DOM, probada en tests/holo-unit.mjs).
// Franjas: mañana 5:00–11:59, tarde 12:00–18:59, noche 19:00–4:59. Máximo un saludo por franja y día.
// El "día" de DUNA para el saludo empieza a las 5:00: abrir a la 1 a. m. cuenta como la noche del día anterior.
// Franjas del texto: mañana 5:00–11:59, tarde 12:00–18:59, noche 19:00–4:59.
// Cuándo saluda (decisión de Andres, t270u): SIEMPRE al abrir DUNA (arranque en frío) y al volver a la app desde segundo plano
// si estuvo fuera 5 minutos o más (para no repetirlo en cambios rápidos de app), con un mínimo de 60 s entre dos saludos.
export const RESUME_GAP_MS = 5 * 60e3, MIN_BETWEEN_MS = 60e3;
export const slotOf = (d = new Date()) => { const h = d.getHours(); return h >= 5 && h < 12 ? 'manana' : h >= 12 && h < 19 ? 'tarde' : 'noche'; };
/** ¿Toca saludar? kind: 'cold' (abrir DUNA) | 'resume' (volver de segundo plano); hiddenMs: tiempo fuera; sinceLastMs: desde el último saludo. */
export function shouldGreet({ kind = 'cold', hiddenMs = 0, sinceLastMs = Infinity, enabled = true } = {}) {
  if (enabled === false) return false;
  if (kind === 'cold') return true;
  return hiddenMs >= RESUME_GAP_MS && sinceLastMs >= MIN_BETWEEN_MS;
}

const SAL = { manana: 'Buenos días', tarde: 'Buenas tardes', noche: 'Buenas noches' };
const ICON = { manana: '☀️', tarde: '🌤️', noche: '🌙' };
const DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
// Consejos cortos por día de la semana y franja (cálculo local, sin IA del servidor ni red)
const TIPS = {
  manana: ['Domingo tranquilo: una caminata corta te sienta bien.', 'Lunes: elige una sola cosa importante para hoy.', 'Martes: empieza por lo más difícil y lo demás fluye.', 'Miércoles: vas por la mitad de la semana, buen ritmo.', 'Jueves: un vaso de agua y a darle.', 'Viernes: cierra pendientes temprano y disfruta la tarde.', 'Sábado: regálate un buen desayuno.'],
  tarde: ['Tómate un descanso y estira un poco.', 'Un vaso de agua y a seguir con calma.', 'Revisa qué te falta y deja lo demás para mañana.', 'Respira hondo un minuto, rinde más.', 'Una pausa corta y retomas con energía.', 'Ya casi es fin de semana, ¡ánimo!', 'Buen momento para salir a despejarte.'],
  noche: ['Baja el brillo y deja el celular un rato antes de dormir.', 'Cierra el día con algo bueno que te haya pasado.', 'Deja listo lo de mañana y descansa tranquilo.', 'Un vaso de agua y a desconectarse.', 'Duerme bien, mañana sigue el plan.', 'Viernes de descanso: te lo ganaste.', 'Antes de dormir, una cosa buena del día.'],
};
export const tipOf = (slot, d = new Date()) => (TIPS[slot] || TIPS.manana)[d.getDay()];
const fmtHora = d => d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
/**
 * Arma el saludo corto. ctx: { name, reminders: [{text, at}] (de hoy), unread: n }.
 * Prioridad de la segunda línea: próximo recordatorio de hoy > chats sin leer > consejo del día.
 */
export function compose({ name = '', reminders = [], unread = 0 } = {}, now = new Date()) {
  const slot = slotOf(now), first = String(name || '').trim().split(/\s+/)[0] || '';
  const title = SAL[slot] + (first ? ', ' + first : '');
  const next = [...reminders].map(r => ({ text: r.text, t: new Date(r.at) })).filter(r => !isNaN(r.t) && r.t >= now).sort((a, b) => a.t - b.t)[0];
  let line, kind;
  if (next) { line = `Hoy a las ${fmtHora(next.t)}: ${clip(next.text, 34)}`; kind = 'recordatorio'; }
  else if (unread > 0) { line = unread === 1 ? 'Tienes 1 chat sin leer.' : `Tienes ${unread} chats sin leer.`; kind = 'chats'; }
  else { line = tipOf(slot, now); kind = 'consejo'; }
  return { slot, icon: ICON[slot], title, line, kind, dia: DIA[now.getDay()], speech: `${title}. ${line}` };
}
/** Duración en pantalla (ms): corta, ~3,6–4,6 s según el largo del texto. */
export const duration = g => Math.min(4600, Math.max(3600, 2400 + (g.title.length + g.line.length) * 28));
