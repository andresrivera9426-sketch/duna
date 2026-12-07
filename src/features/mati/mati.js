// MATI · la acompañante de DUNA. Dos roles con la misma personalidad:
//  💗 Compañía: cariño, escucha activa, recuerda lo que le cuentas, check-ins suaves de mañana y noche.
//  🤝 Amigo: tareas, pendientes, recordatorios con aviso, seguimiento y resumen del día.
// La conversación y la memoria viven en tu cuenta (Supabase, tablas mati_* con RLS: solo tú las ves) y las procesa la función `mati`.
// Voz: usa el controlador ÚNICO de voz de DUNA (features/ia/voz.js): una sola voz, una a la vez; grabar o salir la detiene.
import { sb } from '../../services/sb.js';
import { h, $, icon, btn, menu, toast, sheet, confirmDialog, richText, fmtTime, copyText, prompt } from '../../shared/ui.js';
import { S, savePrefs, emit } from '../../services/state.js';
import { kvGet, kvSet, kvDel } from '../../services/crypto.js';
import { MATI_ID, matiAvatar, setMatiLast, matiLast } from './mati-lite.js';
import { createAvatar } from './avatar.js';
import { CSS } from './mati-style.js';
import { matiStream, openCall, engineOf } from './llamada.js';
export { MATI_ID };

const ROLES = { compania: { label: 'Compañía', emoji: '💗', sub: 'tu compañía' }, amigo: { label: 'Amigo', emoji: '🤝', sub: 'tu amiga · tareas y recordatorios' } };
const isNative = () => !!window.Capacitor?.isNativePlatform?.();
const LN = () => isNative() ? window.Capacitor.Plugins?.LocalNotifications : null;
const prefs = () => (S.prefs.mati ||= {});
const ckey = () => 'mati:' + S.user.id;
const cap = t => String(t || '').replace(/^\p{Ll}/u, c => c.toUpperCase());
const fmtWhen = d => { const x = new Date(d), now = new Date(); const day = x.toDateString() === now.toDateString() ? 'hoy' : x.toDateString() === new Date(Date.now() + 864e5).toDateString() ? 'mañana' : x.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }); return day + ' ' + x.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }); };
function injectCSS() { if (!document.getElementById('mati-css')) document.head.append(h('style', { id: 'mati-css' }, CSS)); }

// ===== Servidor =====
async function loadProfile() { const { data } = await sb.from('mati_profile').select('role,call_me,checkins').eq('user_id', S.user.id).maybeSingle(); return data; }
async function saveProfile(patch) { const { error } = await sb.from('mati_profile').upsert({ user_id: S.user.id, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }); if (error) throw error; }
export async function openTasks() { const { data } = await sb.from('mati_tasks').select('id,title,due_at,done_at,remind,notified_at').eq('user_id', S.user.id).order('done_at', { nullsFirst: true }).order('due_at', { nullsFirst: false }).limit(200); return data || []; }

// ===== Recordatorios en el teléfono =====
// Android (APK con @capacitor/local-notifications): notificación local programada, suena aunque DUNA esté cerrada.
// Web/PWA (iPhone, computador): el servidor envía un Web Push a la hora (si activaste las notificaciones) y deja el aviso en el chat;
// mientras DUNA esté abierta y sin push, aviso dentro de la app.
const NID = id => 2100000000 + Number(id);
const webTimers = new Map();
let lnHooked = false;
export async function syncReminders(tasks) {
  tasks ||= await openTasks().catch(() => null); if (!tasks) return;
  const due = tasks.filter(t => !t.done_at && t.remind && t.due_at && new Date(t.due_at) > new Date());
  const ln = LN();
  if (ln) {
    if (!lnHooked) { lnHooked = true; ln.addListener?.('localNotificationActionPerformed', e => { if (e?.notification?.extra?.mati) { location.hash = '#/c/' + MATI_ID; openMati(true); } }); }
    const prev = JSON.parse(localStorage.getItem('duna-mati-ln') || '[]');
    const keep = new Set(due.map(t => NID(t.id)));
    const gone = prev.filter(id => !keep.has(id)); if (gone.length) await ln.cancel({ notifications: gone.map(id => ({ id })) }).catch(() => {});
    if (due.length) {
      const p = await ln.checkPermissions().catch(() => ({ display: 'denied' }));
      if (p.display !== 'granted') { const r = await ln.requestPermissions().catch(() => ({ display: 'denied' })); if (r.display !== 'granted') { toast('Activa las notificaciones de DUNA para que MATI te avise'); return; } }
      await ln.schedule({ notifications: due.slice(0, 60).map(t => ({ id: NID(t.id), title: '⏰ MATI te recuerda', body: t.title.slice(0, 200), schedule: { at: new Date(t.due_at), allowWhileIdle: true }, extra: { mati: t.id } })) }).catch(() => toast('No se pudo programar el aviso'));
    }
    localStorage.setItem('duna-mati-ln', JSON.stringify([...keep]));
    return;
  }
  webTimers.forEach(clearTimeout); webTimers.clear();
  for (const t of due) {
    const ms = new Date(t.due_at) - Date.now(); if (ms > 864e5) continue;
    webTimers.set(t.id, setTimeout(() => {
      if (!S.prefs.push && 'Notification' in window && Notification.permission === 'granted') navigator.serviceWorker?.ready.then(r => r.showNotification('⏰ MATI te recuerda', { body: t.title, tag: 'mati' + t.id, data: { chat: MATI_ID } })).catch(() => {});
      toast('⏰ MATI te recuerda: ' + t.title, 9000); window.__matiRefresh?.(); setTimeout(() => window.__matiRefresh?.(), 75000); // el servidor deja el aviso en el chat (pg_cron, ≤1 min)
    }, ms));
  }
}

// ===== Chat de MATI =====
let msgs = null, sending = false, role = 'compania', av = null, heroAv = null, voiceUnsub = null;
async function loadMsgs() {
  if (!msgs) msgs = (await kvGet(ckey()).catch(() => null)) || [];
  const { data, error } = await sb.from('mati_msgs').select('id,r,t,at,mood,kind,role,src,voz').eq('user_id', S.user.id).order('id', { ascending: false }).limit(80);
  if (!error && data) { const extra = msgs.filter(x => x.local); msgs = data.reverse().concat(extra); kvSet(ckey(), msgs.filter(x => !x.local).slice(-80)).catch(() => {}); }
  return msgs;
}

/** Abre a MATI (desde la fila fijada, el acceso rápido o #/c/mati). */
export async function openMati(fromRoute = false) {
  injectCSS();
  if (!S.prefs.matiOk && !(await intro())) return;
  const { closeChat } = await import('../chats/chat.js');
  S.current = MATI_ID;
  document.getElementById('app')?.classList.add('in-chat');
  if (!fromRoute && location.hash !== '#/c/' + MATI_ID) history.pushState(null, '', '#/c/' + MATI_ID);
  document.querySelectorAll('.chat-row').forEach(r => r.classList.toggle('active', r.dataset.chat === MATI_ID));
  const l = matiLast(); if (l?.unread) setMatiLast(l, false);
  const pane = $('#pane'); pane.innerHTML = '';
  av?.destroy(); heroAv?.destroy(); voiceUnsub?.();
  role = prefs().role || 'compania';
  av = createAvatar(42, { mood: l?.mood || 'tierna' });
  const sub = h('small', { class: 'mati-sub' }, ROLES[role].sub);
  const taskBadge = h('b', { class: 'mati-badge', hidden: true });
  const tasksB = h('button', { class: 'icon-btn mati-tasks-btn', type: 'button', title: 'Tareas y recordatorios', 'aria-label': 'Tareas y recordatorios', onclick: () => tasksSheet() }, icon('calendar'), taskBadge);
  const head = h('header', { class: 'conv-head mati-head', id: 'conv-head' },
    h('button', { class: 'icon-btn back', 'aria-label': 'Volver', onclick: () => closeChat() }, icon('back')),
    h('button', { class: 'head-id', onclick: () => aboutMati() }, av.el, h('div', null, h('b', null, 'MATI'), sub)),
    h('div', { class: 'acts' }, h('button', { class: 'icon-btn mati-call-btn', id: 'mati-call-btn', type: 'button', title: 'Hablar con MATI (en vivo)', 'aria-label': 'Hablar con MATI en vivo', onclick: () => startCall() }, icon('call')), tasksB, btn('more', 'Más opciones', e => menu([
      { icon: 'call', label: 'Hablar con MATI (en vivo)', action: () => startCall() },
      { icon: 'star', label: 'Lo que MATI recuerda de ti', action: () => memorySheet() },
      { icon: 'settings', label: 'Ajustes de MATI', action: () => settingsSheet() },
      { icon: 'info', label: 'Sobre MATI', action: () => aboutMati() },
      { icon: 'trash', label: 'Borrar conversación y memoria', danger: true, action: () => wipeAll() },
    ], e.currentTarget))));
  const pills = Object.entries(ROLES).map(([k, r]) => h('button', { type: 'button', class: 'mati-pill' + (k === role ? ' on' : ''), dataset: { role: k }, 'aria-pressed': String(k === role), onclick: () => setRole(k, true) }, h('span', null, r.emoji), ' ', r.label));
  const roles = h('div', { class: 'mati-roles', role: 'group', 'aria-label': 'Rol de MATI' }, pills);
  const list = h('div', { class: 'msgs mati-msgs', id: 'msgs', role: 'log', 'aria-live': 'polite' });
  const ta = h('textarea', { rows: 1, placeholder: 'Escríbele a MATI', id: 'mati-input', 'aria-label': 'Escríbele a MATI', maxlength: 3000, enterkeyhint: 'send' });
  const sendB = h('button', { type: 'button', class: 'send-btn mic', id: 'mati-send', 'aria-label': 'Hablarle a MATI' }, icon('mic', 22));
  const chips = h('div', { class: 'mati-quick', id: 'mati-quick' });
  const comp = h('footer', { class: 'composer' }, chips, h('div', { class: 'comp-row' }, h('div', { class: 'comp-box' }, ta), sendB));
  const view = h('div', { class: 'conv wp-' + (S.prefs.wallpaper || 'arena') + ' mati-conv', id: 'conv', dataset: { chat: MATI_ID, role } }, head, roles, list, comp);
  pane.append(view);
  // voz: el avatar habla mientras suena la voz única de DUNA
  import('../ia/voz.js').then(V => { V.interrumpirAlEscribir?.(ta); voiceUnsub = V.onState(on => { av?.setSpeaking(on); heroAv?.setSpeaking(on); sub.textContent = on ? 'hablando…' : sending ? 'escribiendo…' : ROLES[role].sub; }); }).catch(() => {});

  function setRole(k, announce) {
    if (!ROLES[k]) return; const changed = k !== role; role = k; prefs().role = k; savePrefs();
    view.dataset.role = k; pills.forEach(p => { const on = p.dataset.role === k; p.classList.toggle('on', on); p.setAttribute('aria-pressed', String(on)); });
    if (!sending) sub.textContent = ROLES[k].sub; drawQuick();
    if (changed) { av.pulse(); av.setMood(k === 'amigo' ? 'atenta' : 'tierna'); saveProfile({ role: k }).catch(() => {}); if (announce) toast(k === 'amigo' ? '🤝 MATI en modo Amigo: tareas y recordatorios' : '💗 MATI en modo Compañía'); }
  }
  function drawQuick() {
    chips.innerHTML = '';
    const q = role === 'amigo' ? ['¿Qué tengo pendiente?', 'Recuérdame en 30 minutos…', 'Resumen de mi día'] : ['¿Cómo estás, MATI?', 'Hoy me siento…', 'Cuéntame algo bonito'];
    if (msgs?.length > 2) return; // solo al empezar: después estorban
    q.forEach(s => chips.append(h('button', { class: 'chip', type: 'button', onclick: () => { if (s.endsWith('…')) { ta.value = s.slice(0, -1); ta.focus(); } else { ta.value = s; submit(); } } }, s)));
  }
  let rec = null;
  const updateBtn = () => { const has = ta.value.trim(); sendB.innerHTML = ''; sendB.append(icon(has ? 'send' : rec ? 'send' : 'mic', 22)); sendB.classList.toggle('mic', !has && !rec); sendB.setAttribute('aria-label', has ? 'Enviar' : 'Hablarle a MATI'); };
  const help = () => h('div', { class: 'mati-help' }, h('b', null, 'No estás en esto sin compañía'), h('small', null, 'Línea 106 · Ministerio de Salud · gratuita y 24 horas. Si estás en peligro, 123.'),
    h('div', { class: 'row-btns' }, h('a', { class: 'btn primary sm', href: 'tel:106' }, '📞 Llamar a la 106'), h('a', { class: 'btn ghost sm', href: 'tel:123' }, '🚨 123')));
  const taskChip = t => h('div', { class: 'mati-task-chip ' + t.op }, t.op === 'done' ? '✅' : t.op === 'delete' ? '🗑️' : t.at ? '⏰' : '📝', h('span', null, cap(t.title)), t.at && t.op !== 'done' && t.op !== 'delete' ? h('em', null, fmtWhen(t.at)) : null);
  const bubbleOf = (x, i) => {
    const me = x.r === 'u';
    const speakB = !me && !x.err ? h('button', { class: 'ia-act', title: 'Escuchar', 'aria-label': 'Escuchar', onclick: e => { e.stopPropagation(); speak(x.t, e.currentTarget); } }, '🔊') : null;
    const b = h('div', { class: 'bubble first' + (me ? '' : ' ai mati-b') + (x.err ? ' ia-err' : '') + (x.kind === 'reminder' ? ' mati-rem' : '') },
      !me ? h('b', { class: 'sender mati-label' }, x.kind === 'reminder' ? '⏰ MATI' : x.kind === 'checkin' ? '🌙 MATI'.replace('🌙', new Date(x.at).getHours() < 12 ? '☀️' : '🌙') : 'MATI') : null,
      h('div', { class: 'txt', html: richText((x.voz && me ? '🎙️ ' : '') + x.t) }),
      x.tasks?.length ? h('div', { class: 'mati-tasks' }, x.tasks.map(taskChip)) : null,
      x.kind === 'crisis' || x.crisis ? help() : null,
      (x.src || x.sources)?.length ? h('div', { class: 'mati-src' }, h('span', null, 'Fuentes:'), (x.src || x.sources).map(z => h('a', { href: z.u, target: '_blank', rel: 'noopener' }, z.t))) : null,
      h('span', { class: 'meta' }, fmtTime(x.at), speakB));
    const act = e => { e.preventDefault?.(); menu([{ icon: 'copy', label: 'Copiar', action: () => copyText(x.t) }, !me && !x.err ? { icon: 'headphones', label: 'Escuchar', action: () => speak(x.t) } : null], e.clientX != null ? { x: e.clientX, y: e.clientY } : b); };
    b.addEventListener('contextmenu', act);
    let lp; b.addEventListener('touchstart', () => { lp = setTimeout(() => act({}), 480); }, { passive: true });
    ['touchend', 'touchmove'].forEach(ev => b.addEventListener(ev, () => clearTimeout(lp), { passive: true }));
    return h('div', { class: 'mrow first' + (me ? ' me' : ''), dataset: { i } }, h('div', { class: 'bcol' }, b));
  };
  function hero() {
    heroAv?.destroy(); heroAv = createAvatar(msgs.length ? 96 : 150, { mood: av.mood });
    return h('div', { class: 'mati-hero' + (msgs.length ? ' small' : '') }, heroAv.el,
      msgs.length ? null : h('div', null, h('h3', null, `Hola${S.me?.display_name ? ', ' + S.me.display_name.split(' ')[0] : ''}. Soy MATI`),
        h('p', { class: 'muted' }, role === 'amigo' ? 'Estoy en modo Amigo: dime qué tienes pendiente y yo te lo recuerdo a tiempo.' : 'Estoy aquí para acompañarte. Cuéntame cómo va tu día; me acuerdo de lo que me cuentes.'),
        engineOf() ? h('button', { class: 'mati-call-cta', id: 'mati-call-cta', type: 'button', onclick: () => startCall() }, icon('call', 18), 'Hablar con MATI en vivo') : null));
  }
  function draw() {
    list.innerHTML = '';
    list.append(hero());
    list.append(h('div', { class: 'sys e2e' }, h('span', null, '💗 MATI es una inteligencia artificial. Recuerda lo que le cuentas en tu cuenta (solo tú lo ves) y puedes borrarlo cuando quieras.')));
    msgs.forEach((x, i) => list.append(bubbleOf(x, i)));
    if (sending) list.append(h('div', { class: 'mrow first', id: 'mati-typing' }, h('div', { class: 'bcol' }, h('div', { class: 'bubble first ai mati-b' }, h('span', { class: 'ia-dots' }, h('i'), h('i'), h('i'))))));
    list.scrollTop = list.scrollHeight;
    drawQuick();
  }
  async function refreshTasks() { const t = await openTasks().catch(() => []); const n = t.filter(x => !x.done_at).length; taskBadge.hidden = !n; taskBadge.textContent = n; syncReminders(t); return t; }
  (window.__duna ||= {}).mati = { av: () => av, hero: () => heroAv, role: () => role, memory: () => memorySheet(), settings: () => settingsSheet() };
  function startCall() {
    stopVoice();
    openCall({ role, setRole: k => setRole(k, false), onTurn: (text, d) => { if (d.tasks?.length) refreshTasks(); if (d.learned?.length || d.tema) toast('💗 MATI lo recordará', 1600); setMatiLast({ r: 'm', t: d.reply, at: d.at, mood: d.mood }); },
      onEnd: () => { av.setMood(prefs().role === 'amigo' ? 'atenta' : 'tierna'); window.__matiRefresh?.(); } });
  }
  window.__matiRefresh = async () => { if (S.current !== MATI_ID) return; await loadMsgs(); draw(); refreshTasks(); };
  async function submit(voice) {
    const text = (voice?.text ?? ta.value).trim(); if (!text || sending) return;
    if (!voice) { ta.value = ''; ta.style.height = 'auto'; updateBtn(); }
    stopVoice();
    const mine = { r: 'u', t: text, at: new Date().toISOString(), local: true }; msgs.push(mine);
    sending = true; sub.textContent = 'escribiendo…'; av.setThinking(true); heroAv?.setThinking(true); draw(); setMatiLast({ r: 'u', t: text, at: mine.at });
    let reply = null;
    try {
      // en streaming: la burbuja de MATI se va llenando mientras escribe
      let live = null, liveTxt = '';
      const r = await matiStream({ mode: 'chat', text, role }, { onDelta: d => {
        liveTxt += d;
        if (!live) { sending = false; draw(); sending = true; document.getElementById('mati-typing')?.remove(); const row = bubbleOf({ r: 'm', t: '', at: new Date().toISOString() }, -1); row.id = 'mati-live'; list.append(row); live = row.querySelector('.txt'); }
        live.innerHTML = richText(liveTxt); list.scrollTop = list.scrollHeight;
      } });
      delete mine.local;
      reply = { r: 'm', t: r.reply, at: r.at || new Date().toISOString(), mood: r.mood, kind: r.crisis ? 'crisis' : 'chat', tasks: r.tasks, crisis: r.crisis, src: r.sources };
      msgs.push(reply); av.setMood(r.mood); heroAv?.setMood(r.mood);
      if (r.role && r.role !== role) setRole(r.role, false);
      if (r.tasks?.length) refreshTasks();
      if (r.learned?.length || r.tema) toast('💗 MATI lo recordará', 1800);
      setMatiLast({ r: 'm', t: r.reply, at: reply.at, mood: r.mood });
      kvSet(ckey(), msgs.filter(x => !x.local && !x.err).slice(-80)).catch(() => {});
    } catch (e) { msgs.push({ r: 'm', t: e.message, at: new Date().toISOString(), err: true }); }
    sending = false; av.setThinking(false); heroAv?.setThinking(false); sub.textContent = ROLES[role].sub;
    if (S.current === MATI_ID) draw();
    // si le hablaste con la voz (o activaste «responder con voz»), te responde hablando: una sola voz
    if (reply && S.current === MATI_ID && (voice || prefs().autoVoz)) { const b = [...document.querySelectorAll('#msgs .ia-act[aria-label="Escuchar"]')].pop(); speak(reply.t, b); }
  }
  // nota de voz → texto (IA DUNA transcribe) → MATI responde hablando
  async function voiceToggle() {
    if (rec) {
      const r = rec; rec = null; sendB.classList.remove('rec'); ta.placeholder = 'Escríbele a MATI'; ta.disabled = false; updateBtn();
      try {
        const { blob, dur } = await r.stop(); if (dur < 0.6) return toast('Habla un poquito más');
        sending = true; sub.textContent = 'escuchándote…'; av.setThinking(true); draw();
        const { askIA, blobB64 } = await import('../ia/ia.js');
        const tr = await askIA('transcribe', { audio: { m: (blob.type || 'audio/webm').split(';')[0], d: await blobB64(blob) } });
        sending = false; const text = String(tr?.text || '').trim();
        if (!text || /no se entiende/i.test(text)) { av.setThinking(false); sub.textContent = ROLES[role].sub; draw(); return toast('No te entendí bien, ¿me lo repites?'); }
        submit({ text });
      } catch (e) { sending = false; av.setThinking(false); sub.textContent = ROLES[role].sub; draw(); toast(e.message); }
      return;
    }
    try { stopVoice(); const { VoiceRecorder } = await import('../../services/media.js'); rec = new VoiceRecorder(); await rec.start(); sendB.classList.add('rec'); ta.placeholder = '🎤 Te escucho… toca ➤ para enviar'; ta.disabled = true; updateBtn(); }
    catch { rec = null; toast('No se pudo usar el micrófono'); }
  }
  ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; updateBtn(); });
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); submit(); } });
  sendB.addEventListener('pointerdown', e => { if (document.activeElement === ta) e.preventDefault(); });
  sendB.addEventListener('click', e => { e.preventDefault(); if (rec) return voiceToggle(); const keep = document.activeElement === ta; if (ta.value.trim()) { submit(); if (keep) ta.focus({ preventScroll: true }); } else voiceToggle(); });
  msgs = msgs || (await kvGet(ckey()).catch(() => null)) || []; draw(); updateBtn();
  loadMsgs().then(() => { if (S.current === MATI_ID && !sending) draw(); }).catch(() => {});
  loadProfile().then(p => { if (p?.role && p.role !== role) setRole(p.role, false); if (p) { prefs().checkins = p.checkins !== false; prefs().callMe = p.call_me || ''; savePrefs(); } }).catch(() => {});
  refreshTasks();
  if (!matchMedia('(pointer:coarse)').matches) ta.focus();
}

// Voz: SIEMPRE el controlador único de DUNA. Con el núcleo nuevo (voz-control.js, reexportado por voz.js) se usa decir() con dueño
// 'mati' (corta cualquier otra voz, no repite, misma voz toda la sesión); con el anterior, speak() del mismo reproductor único.
async function speak(text, btnEl) { const V = await import('../ia/voz.js'); return V.decir ? V.decir(text, { dueño: 'mati', boton: btnEl || null }) : V.speak(text, btnEl); }
const stopVoice = () => import('../ia/voz.js').then(V => V.stop('mati')).catch(() => {});
if (typeof window !== 'undefined') addEventListener('hashchange', () => { if (location.hash !== '#/c/' + MATI_ID) stopVoice(); }); // salir de MATI la calla

// ===== Hojas =====
function intro() {
  injectCSS();
  return new Promise(res => {
    const a = createAvatar(120, { mood: 'tierna' }); let ok = false;
    const s = sheet('Conoce a MATI', h('div', { class: 'form mati-intro' }, h('div', { class: 'center' }, a.el),
      h('p', null, h('b', null, 'MATI es tu acompañante en DUNA.'), ' Tiene dos roles y puedes cambiar cuando quieras:'),
      h('p', null, '💗 ', h('b', null, 'Compañía:'), ' te escucha, te pregunta cómo estás y se acuerda de lo que le cuentas.'),
      h('p', null, '🤝 ', h('b', null, 'Amigo:'), ' te ayuda con tareas, pendientes y recordatorios con aviso.'),
      h('p', { class: 'muted small' }, 'MATI es una inteligencia artificial, no una persona ni un profesional de salud. Lo que le escribes se procesa en un servicio externo de IA (plan gratuito, que puede usarlo para mejorar sus modelos) y su memoria (conversación, recuerdos, ánimo y tareas) se guarda en tu cuenta de DUNA: solo tú la ves y la puedes borrar en ⋮. No le compartas contraseñas ni datos bancarios.'),
      h('p', { class: 'muted small' }, 'Si alguna vez estás en crisis, llama a la Línea 106 (gratuita, 24 horas) o al 123.'),
      h('div', { class: 'row-btns' }, h('button', { class: 'btn ghost', onclick: () => s.close(true) }, 'Ahora no'), h('button', { class: 'btn primary', id: 'mati-start', onclick: () => { ok = true; S.prefs.matiOk = true; savePrefs(); s.close(); res(true); } }, 'Empezar'))),
      { onclose: () => { a.destroy(); if (!ok) res(false); } });
  });
}
export function aboutMati() {
  injectCSS(); const a = createAvatar(110, { mood: 'alegre' });
  sheet('MATI', h('div', { class: 'form mati-intro' }, h('div', { class: 'center' }, a.el),
    h('p', null, 'Soy MATI, la acompañante de DUNA. En ', h('b', null, 'Compañía'), ' te escucho y te acompaño; en ', h('b', null, 'Amigo'), ' te ayudo con tareas y recordatorios. Soy una IA: me importa lo que me cuentas y lo recuerdo, pero no reemplazo a tu gente ni a un profesional.'),
    h('p', { class: 'muted small' }, 'Avisos: en la app Android te llegan como notificación del teléfono aunque DUNA esté cerrada; en la web o el iPhone (DUNA instalada en la pantalla de inicio) llegan por notificación push si las activaste en DUNA, y siempre quedan en este chat.'),
    h('p', { class: 'muted small' }, 'Línea 106 (Ministerio de Salud): gratuita, confidencial y 24/7 · Emergencias: 123.')), { onclose: () => a.destroy() });
}
async function tasksSheet() {
  const box = h('div', { class: 'mati-tlist' }, h('p', { class: 'muted' }, 'Cargando…'));
  const inp = h('input', { type: 'text', placeholder: 'Nueva tarea (ej. pagar el internet)', maxlength: 300, id: 'mati-new-task' });
  const when = h('input', { type: 'datetime-local', 'aria-label': 'Fecha y hora del aviso (opcional)' });
  const sumB = h('button', { class: 'btn ghost sm', type: 'button', onclick: () => summary() }, '📋 Resumen de hoy');
  const addB = h('button', { class: 'btn primary sm', type: 'button', onclick: async () => {
    const title = inp.value.trim(); if (!title) return inp.focus();
    const at = when.value ? new Date(when.value) : null; if (at && at <= new Date()) return toast('Esa hora ya pasó');
    const { error } = await sb.from('mati_tasks').insert({ title, due_at: at?.toISOString() || null, remind: !!at }); if (error) return toast('No se pudo guardar');
    inp.value = ''; when.value = ''; toast(at ? '⏰ Listo, te aviso ' + fmtWhen(at) : '📝 Anotado'); paint(); } }, 'Añadir');
  const s = sheet('Tareas y recordatorios', h('div', { class: 'form' }, h('div', { class: 'mati-add' }, inp, when, addB), box, h('div', { class: 'row-btns' }, sumB)), { wide: true });
  let tasks = [];
  async function paint() {
    tasks = await openTasks().catch(() => []); syncReminders(tasks); box.innerHTML = '';
    const open = tasks.filter(t => !t.done_at), done = tasks.filter(t => t.done_at).slice(0, 15);
    if (!open.length) box.append(h('p', { class: 'muted' }, 'No tienes pendientes. Pídeselos a MATI en el chat («recuérdame mañana a las 7 llamar a mi mamá») o añádelos aquí.'));
    const row = t => h('div', { class: 'mati-trow' + (t.done_at ? ' done' : '') + (!t.done_at && t.due_at && new Date(t.due_at) < new Date() ? ' late' : '') },
      h('button', { class: 'nt-ck', type: 'button', 'aria-label': t.done_at ? 'Marcar pendiente' : 'Marcar hecha', onclick: async () => { await sb.from('mati_tasks').update({ done_at: t.done_at ? null : new Date().toISOString() }).eq('id', t.id); paint(); window.__matiRefresh?.(); } }, t.done_at ? icon('check', 16) : null),
      h('div', { class: 'grow' }, h('span', null, cap(t.title)), t.due_at ? h('small', null, (t.done_at ? '' : new Date(t.due_at) < new Date() ? '⚠️ ' : '⏰ ') + fmtWhen(t.due_at)) : null),
      btn('trash', 'Eliminar', async () => { await sb.from('mati_tasks').delete().eq('id', t.id); paint(); window.__matiRefresh?.(); }));
    open.forEach(t => box.append(row(t)));
    if (done.length) { box.append(h('div', { class: 'sec-label' }, 'Hechas')); done.forEach(t => box.append(row(t))); }
  }
  function summary() {
    const today = new Date().toDateString(), open = tasks.filter(t => !t.done_at);
    const hoy = open.filter(t => t.due_at && new Date(t.due_at).toDateString() === today), late = open.filter(t => t.due_at && new Date(t.due_at) < new Date() && new Date(t.due_at).toDateString() !== today), sin = open.filter(t => !t.due_at);
    const doneToday = tasks.filter(t => t.done_at && new Date(t.done_at).toDateString() === today);
    const L = (a, f) => a.map(t => '• ' + t.title + (f && t.due_at ? ' (' + fmtWhen(t.due_at) + ')' : '')).join('\n');
    sheet('📋 Resumen de hoy', h('div', { class: 'form' }, h('div', { class: 'txt', html: richText([
      `*Para hoy:* ${hoy.length ? '\n' + L(hoy, true) : 'nada programado 🙌'}`, late.length ? `*Atrasadas:*\n${L(late, true)}` : '', sin.length ? `*Sin fecha:*\n${L(sin)}` : '', `*Hechas hoy:* ${doneToday.length ? doneToday.length + ' ✅' : 'aún ninguna'}`].filter(Boolean).join('\n\n')) })));
  }
  paint(); return s;
}
const KINDS = { dato: '📌 Dato', gusto: '💛 Gusto', persona: '👤 Persona', meta: '🎯 Meta', fecha: '📅 Fecha', estilo: '💬 Cómo hablarte' };
export async function memorySheet() {
  injectCSS();
  const box = h('div', null, h('p', { class: 'muted' }, 'Cargando…'));
  const inp = h('input', { type: 'text', placeholder: 'Algo que quieres que MATI sepa (ej. Vivo en Mocoa)', maxlength: 300, id: 'mati-new-mem' });
  const kind = h('select', { 'aria-label': 'Tipo' }, Object.entries(KINDS).map(([k, l]) => h('option', { value: k }, l)));
  const addB = h('button', { class: 'btn primary sm', type: 'button', id: 'mati-add-mem', onclick: async () => {
    const t = inp.value.trim(); if (t.length < 3) return inp.focus();
    const { error } = await sb.from('mati_memory').insert({ user_id: S.user.id, k: kind.value, t }); if (error) return toast('No se pudo guardar');
    inp.value = ''; toast('💗 MATI lo recordará'); paint(); } }, 'Añadir');
  sheet('Lo que MATI recuerda', h('div', { class: 'form' }, h('p', { class: 'muted small' }, 'Esto lo guarda MATI en tu cuenta (en cualquier dispositivo donde entres) para acompañarte mejor. Solo tú lo ves. Puedes añadir, corregir (✏️) u olvidar (🗑️).'),
    h('div', { class: 'mati-add' }, inp, kind, addB), box), { wide: true });
  const edit = async (title, value) => { const v = await prompt(title, { value, max: 300 }); return v === null ? null : v.trim(); };
  const paint = async () => {
    const [{ data: mem }, { data: moods }, { data: prof }, { data: topics }] = await Promise.all([sb.from('mati_memory').select('id,k,t,at').order('id', { ascending: false }).limit(200), sb.from('mati_mood').select('mood,at').order('id', { ascending: false }).limit(21), sb.from('mati_profile').select('summary').maybeSingle(), sb.from('mati_topics').select('id,t,follow_at,status,outcome,created_at').order('id', { ascending: false }).limit(60)]);
    box.innerHTML = '';
    if (prof?.summary) box.append(h('div', { class: 'mati-sum' }, h('b', null, 'Resumen de lo que han hablado '), btn('edit', 'Corregir el resumen', async () => { const v = await edit('Resumen que MATI usa para no perder el hilo', prof.summary); if (v === null) return; await sb.from('mati_profile').update({ summary: v, updated_at: new Date().toISOString() }).eq('user_id', S.user.id); paint(); }), h('p', null, prof.summary)));
    if (moods?.length) { const E = { feliz: '😊', tranquilo: '😌', tranquila: '😌', cansado: '🥱', cansada: '🥱', triste: '😢', estresado: '😣', estresada: '😣', ansioso: '😟', ansiosa: '😟', enojado: '😠', enojada: '😠', emocionado: '🤩', emocionada: '🤩', solo: '🫂', sola: '🫂' };
      box.append(h('div', { class: 'mati-moods' }, h('b', null, 'Tu ánimo reciente'), h('div', null, moods.slice().reverse().map(m => h('span', { class: 'mati-mood', title: m.mood + ' · ' + new Date(m.at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) }, E[m.mood] || '•'))))); }
    if (topics?.length) {
      box.append(h('div', { class: 'sec-label' }, '🧵 Temas que MATI te está siguiendo'));
      topics.forEach(t => box.append(h('div', { class: 'mati-topic ' + t.status, dataset: { id: t.id } },
        h('div', { class: 'grow' }, h('span', null, (t.status === 'cerrado' ? '✅ ' : '🧵 ') + t.t), h('small', null, t.status === 'cerrado' ? (t.outcome || 'Cerrado') : 'Te pregunta cómo te fue' + (t.follow_at ? ' después del ' + fmtWhen(t.follow_at) : ' en unos días'))),
        t.status === 'abierto' ? btn('check', 'Ya pasó, cerrar', async () => { await sb.from('mati_topics').update({ status: 'cerrado', updated_at: new Date().toISOString() }).eq('id', t.id); paint(); }) : null,
        btn('trash', 'Olvidar', async () => { await sb.from('mati_topics').delete().eq('id', t.id); paint(); }))));
    }
    box.append(h('div', { class: 'sec-label' }, '💗 Lo que sabe de ti'));
    if (!mem?.length) box.append(h('p', { class: 'muted' }, 'Todavía no recuerda nada. Cuéntale de ti cuando quieras.'));
    (mem || []).forEach(m => box.append(h('div', { class: 'mati-trow', dataset: { id: m.id } }, h('span', null, (KINDS[m.k] || '📌').split(' ')[0]), h('div', { class: 'grow' }, h('span', null, m.t)),
      btn('edit', 'Corregir', async () => { const v = await edit('Corrige este recuerdo', m.t); if (!v) return; await sb.from('mati_memory').update({ t: v }).eq('id', m.id); paint(); }),
      btn('trash', 'Olvidar', async () => { await sb.from('mati_memory').delete().eq('id', m.id); paint(); }))));
  };
  paint();
}
/** Ajustes › MATI (desde los Ajustes de DUNA) */
export function matiAjustes() { injectCSS(); settingsSheet(); }
async function settingsSheet() {
  const p = prefs();
  const sw = (id, label, checked, on) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', id, checked, onchange: e => on(e.target.checked) }), h('span', null, label));
  sheet('Ajustes de MATI', h('div', { class: 'form' },
    sw('mati-ci', 'Check-ins suaves: un saludo en la mañana y otro en la noche cuando abras DUNA (máximo 2 al día, sin notificaciones)', p.checkins !== false, v => { p.checkins = v; savePrefs(); saveProfile({ checkins: v }).catch(() => {}); }),
    sw('mati-voz', 'Responder siempre con voz (si le hablas con el micrófono, siempre te responde hablando)', !!p.autoVoz, v => { p.autoVoz = v; savePrefs(); }),
    sw('mati-barge', 'Modo llamada: si hablas mientras MATI habla, ella se calla y te escucha (con audífonos funciona mejor; desactívalo si se interrumpe sola con el ruido)', p.barge !== false, v => { p.barge = v; savePrefs(); }),
    h('button', { class: 'btn ghost', type: 'button', onclick: () => memorySheet() }, '🧠 Lo que MATI recuerda (ver y editar)'),
    h('button', { class: 'btn ghost', type: 'button', onclick: async () => { const v = await prompt('¿Cómo quieres que te diga MATI?', { value: p.callMe || '', placeholder: 'Tu nombre o apodo', max: 40 }); if (v === null) return; p.callMe = v.trim(); savePrefs(); await saveProfile({ call_me: v.trim() || null }).catch(() => {}); toast(v.trim() ? 'MATI te dirá ' + v.trim() + ' 💗' : 'Listo'); } }, '💬 Cómo quieres que te llame'),
    h('p', { class: 'muted small' }, 'La voz de MATI es la misma voz de DUNA (Ajustes › IA DUNA › Voz).')));
}
async function wipeAll() {
  if (!(await confirmDialog('MATI olvidará todo: la conversación, lo que recuerda de ti, los temas que te sigue, tu ánimo y tus tareas. No se puede deshacer.', 'Borrar todo', true))) return;
  for (const t of ['mati_msgs', 'mati_memory', 'mati_mood', 'mati_tasks', 'mati_topics', 'mati_profile']) await sb.from(t).delete().eq('user_id', S.user.id);
  msgs = []; await kvDel(ckey()).catch(() => {}); try { localStorage.removeItem('duna-mati-last:' + S.user.id); } catch {} await syncReminders([]); emit('chats');
  toast('Listo. Empezamos de cero 💗'); if (S.current === MATI_ID) openMati(true);
}
