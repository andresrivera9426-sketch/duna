// Ajustes → Notificaciones → Diagnóstico y Modo descanso (diferido: no pesa en el arranque)
import { sb } from '../../services/sb.js';
import { h, icon, toast, sheet } from '../../shared/ui.js';
import { S, savePrefs } from '../../services/state.js';

const isNative = () => document.documentElement.classList.contains('native');
const fmtMin = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const toMin = v => { const [a, b] = String(v).split(':').map(Number); return (a * 60 + (b || 0)) % 1440; };

/** Revisa, paso a paso, por qué podrían no llegar los avisos. Cada punto dice qué pasa y ofrece arreglarlo. */
export async function checks() {
  const out = [];
  const add = (id, ok, label, detail, fix, fixLabel) => out.push({ id, ok, label, detail, fix, fixLabel });
  if (isNative()) {
    const N = await import('../../services/native.js');
    const i = (await N.nativeInfo()) || {};
    add('perm', !!i.notifications, 'Permiso de notificaciones', i.notifications ? 'Concedido' : (i.sdk >= 33 ? 'Android 13+ exige aceptar el permiso' : 'Las notificaciones de DUNA están apagadas en Android'), () => N.enableNativeNotifications(), 'Activar');
    add('fcm', !!(i.hasFcm && i.fcm), 'Entrega con la app cerrada', i.hasFcm && i.fcm ? 'Firebase Cloud Messaging listo' : i.connected ? 'Sin FCM: usa la conexión propia de DUNA (más sensible al ahorro de batería)' : 'Sin FCM y sin conexión propia en este momento', () => N.Duna.fcmToken?.().catch(() => {}), 'Reintentar');
    add('reg', !!i.registered, 'Teléfono registrado en el servidor', i.registered ? 'Sí' : 'Aún no: abre DUNA con internet unos segundos', () => N.enableNativeNotifications(), 'Registrar');
    add('bat', !!i.battery, 'Batería sin restricción', i.battery ? 'Sí' : 'Con la pantalla apagada los avisos pueden llegar tarde', () => N.Duna.requestBattery(), 'Permitir');
    add('svc', i.fcm ? true : !!i.service, 'Servicio en segundo plano', i.fcm ? 'No hace falta (FCM)' : i.service ? 'Activo' : 'Detenido por el sistema', () => N.Duna.openAutostart(), 'Inicio automático');
  } else {
    const perm = 'Notification' in window ? Notification.permission : 'unsupported';
    add('perm', perm === 'granted', 'Permiso del navegador', ({ granted: 'Concedido', denied: 'Bloqueado: actívalo en el candado de la barra de direcciones', default: 'Sin decidir', unsupported: 'Este navegador no muestra notificaciones' })[perm], async () => { await Notification.requestPermission(); }, 'Pedir permiso');
    const reg = await navigator.serviceWorker?.getRegistration().catch(() => null);
    add('sw', !!reg?.active, 'Servicio de DUNA instalado', reg?.active ? 'Activo' : 'No instalado (recarga la página)', () => location.reload(), 'Recargar');
    const sub = await reg?.pushManager?.getSubscription().catch(() => null);
    add('push', !!sub, 'Push con la app cerrada', sub ? 'Suscrito en este navegador' : /iPhone|iPad/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches ? 'En iPhone/iPad instala DUNA en la pantalla de inicio' : 'Desactivado', async () => { const a = await import('../auth/account.js'); await a.enablePush(); }, 'Activar push');
  }
  const { data: q } = await sb.from('quiet_hours').select('*').maybeSingle();
  const now = new Date(), m = now.getHours() * 60 + now.getMinutes();
  const quietNow = q?.enabled && (q.start_min <= q.end_min ? m >= q.start_min && m < q.end_min : m >= q.start_min || m < q.end_min);
  add('quiet', !quietNow, 'Modo descanso', q?.enabled ? (quietNow ? `Activo ahora (${fmtMin(q.start_min)}–${fmtMin(q.end_min)}): los mensajes no avisan, las llamadas sí` : `Programado ${fmtMin(q.start_min)}–${fmtMin(q.end_min)}`) : 'Apagado', () => quietSheet(), 'Cambiar');
  return out;
}

export async function diagSheet() {
  const list = h('div', { class: 'ndiag' }, h('div', { class: 'spinner sm' }));
  const res = h('p', { class: 'fine', id: 'ndiag-res' });
  const paint = async () => {
    const cs = await checks();
    list.replaceChildren(...cs.map(c => h('div', { class: 'ndiag-row ' + (c.ok ? 'ok' : 'bad'), 'data-id': c.id },
      h('span', { class: 'ndiag-ic' }, c.ok ? '✓' : '!'),
      h('div', { class: 'grow' }, h('b', null, c.label), h('small', null, c.detail)),
      !c.ok && c.fix ? h('button', { class: 'btn sm ghost', onclick: async () => { try { await c.fix(); } catch (e) { toast(e.message); } setTimeout(paint, 900); } }, c.fixLabel) : null)));
  };
  const test = h('button', { class: 'btn primary', id: 'ndiag-test', onclick: async () => {
    test.disabled = true; res.textContent = 'Enviando una notificación de prueba desde el servidor…';
    try {
      const { data, error } = await sb.functions.invoke('push?self=1', { body: {} });
      if (error) throw error;
      const nat = (data.native || []), web = data.web || [];
      const okN = nat.filter(n => n.r?.status === 200 || n.r?.broadcast === 202).length, okW = web.filter(s => s >= 200 && s < 300).length;
      res.textContent = `Servidor: enviado a ${okN} de ${nat.length} teléfono(s) y ${okW} de ${web.length} navegador(es). Si no ves el aviso en unos segundos, revisa los puntos marcados con “!”.`;
    } catch (e) { res.textContent = 'No se pudo enviar la prueba: ' + (e.message || e); }
    setTimeout(() => { test.disabled = false; }, 20000);
  } }, icon('bell', 18), 'Enviarme una prueba desde el servidor');
  sheet('Diagnóstico de notificaciones', h('div', { class: 'form' },
    h('p', { class: 'muted' }, 'Revisamos cada paso del camino de un aviso: permiso, servicio de entrega, registro en el servidor, batería y Modo descanso.'),
    list, test, res,
    h('p', { class: 'fine' }, 'Los avisos muestran quién escribe y un adelanto: “📄 Documento: contrato.pdf”, “🎤 Nota de voz”, o el texto. En chats cifrados 1:1 el adelanto se descifra en tu dispositivo. Los chats silenciados y el Modo descanso no avisan; las llamadas siempre suenan.')));
  paint();
}

/** Modo descanso: el servidor no envía avisos de mensajes en ese horario (las llamadas sí). IA DUNA puede proponer el horario según tu rutina. */
export async function quietSheet(suggest) {
  const { data: q0 } = await sb.from('quiet_hours').select('*').maybeSingle();
  const q = q0 || { enabled: false, start_min: suggest?.start ?? 1350, end_min: suggest?.end ?? 390 };
  const en = h('input', { type: 'checkbox', id: 'quiet-on', checked: !!q.enabled });
  const a = h('input', { type: 'time', id: 'quiet-start', value: fmtMin(suggest?.start ?? q.start_min) });
  const b = h('input', { type: 'time', id: 'quiet-end', value: fmtMin(suggest?.end ?? q.end_min) });
  const s = sheet('Modo descanso', h('div', { class: 'form' },
    suggest ? h('p', { class: 'ia-hint' }, '✦ IA DUNA propone este horario según cuándo sueles dejar y retomar DUNA.') : null,
    h('label', { class: 'switch' }, en, h('span', null, 'Silenciar avisos de mensajes de noche')),
    h('div', { class: 'row2' }, h('label', null, 'Desde', a), h('label', null, 'Hasta', b)),
    h('p', { class: 'fine' }, 'Durante el Modo descanso el servidor no envía avisos de mensajes; las llamadas siguen sonando. Al abrir DUNA verás todo lo que llegó.'),
    h('button', { class: 'btn primary', id: 'quiet-save', onclick: async () => {
      const row = { user_id: S.user.id, enabled: en.checked, start_min: toMin(a.value), end_min: toMin(b.value), tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Bogota', updated_at: new Date().toISOString() };
      const { error } = await sb.from('quiet_hours').upsert(row);
      if (error) return toast('No se pudo guardar: ' + error.message);
      S.prefs.quiet = { on: row.enabled, a: row.start_min, b: row.end_min }; savePrefs();
      toast(row.enabled ? `Modo descanso ${fmtMin(row.start_min)}–${fmtMin(row.end_min)}` : 'Modo descanso apagado'); s.close();
    } }, 'Guardar')));
}
