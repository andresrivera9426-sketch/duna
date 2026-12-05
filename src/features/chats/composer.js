import { sb, rpc } from '../../services/sb.js';
import { h, $, icon, btn, menu, toast, sheet, fmtDur, fmtSize, debounce } from '../../shared/ui.js';
import { S, sendMessage, previewText, nameOf, chatTitle, encryptFor, isE2E, findMsg, emit, upsertMsg } from '../../services/state.js';
import { compressImage, compressVideo, videoInfo, audioDuration, uploadXHR, uploadToChat, VoiceRecorder, LIMITS } from '../../services/media.js';
import { quoteBlock } from './bubbles.js';
import { sendTyping, renderMsgs, emojiSheet } from './chat.js';
import { STICKERS, stickerUrl, EMOJI, recentEmoji } from '../../shared/stickers.js';
import { gifUrl, searchGifs } from '../../shared/gifs.js';
import { avatar } from '../../shared/people.js';
import { QUICK_REPLIES, scheduleSheet } from './extras.js';
import { iaMention, iaAvatar } from '../ia/ia-lite.js';
import { pdfPages } from '../../shared/doctype.js';
import { on } from '../../services/state.js';
import { fxPrefs, autoFx, FX_BY_ID } from '../fx/prefs.js';
import { playFx } from '../fx/trigger.js';
const fxOn = () => fxPrefs().on !== false;
const _pred = () => import('../ia/predict.js');
let predRefresh = null;
on('msgs', id => { if (id === S.current) predRefresh?.(); });
const _m9922 = () => import('../ia/ia.js');
const iaConsent = (...a) => _m9922().then(m => m.iaConsent(...a));
const iaReplyInChat = (...a) => _m9922().then(m => m.iaReplyInChat(...a));
const iaRewrite = (...a) => _m9922().then(m => m.iaRewrite(...a));
const iaSuggest = (...a) => _m9922().then(m => m.iaSuggest(...a));

let reply = null, editing = null, ta = null, rec = null;
export function composer(c) {
  reply = null; editing = null;
  const wrap = h('footer', { class: 'composer', id: 'composer' });
  const isAdmin = ['owner', 'admin'].includes(c.my_role);
  const peer = c.type === 'direct' ? S.profiles.get(c.other_id) : null;
  if (peer?.i_blocked) {
    wrap.append(h('button', { class: 'blocked-bar', onclick: async () => { await sb.from('blocks').delete().eq('blocker_id', S.user.id).eq('blocked_id', peer.id); peer.i_blocked = false; toast('Contacto desbloqueado'); import('./chat.js').then(m => m.openChat(c.id)); } }, 'Bloqueaste a este contacto. Toca para desbloquear.'));
    return wrap;
  }
  if (c.only_admins_send && !isAdmin) {
    wrap.append(h('div', { class: 'readonly-bar' }, c.type === 'channel' ? h('span', null, icon('channel', 18), ' Sigues este canal · solo los administradores publican') : 'Solo los administradores pueden enviar mensajes'));
    return wrap;
  }
  const extra = h('div', { class: 'comp-extra', id: 'comp-extra' });
  ta = h('textarea', { rows: 1, placeholder: 'Mensaje', id: 'msg-input', 'aria-label': 'Escribe un mensaje', maxlength: 8000, enterkeyhint: 'send' });
  const sendB = h('button', { type: 'button', class: 'send-btn', id: 'send-btn', 'aria-label': 'Enviar' }, icon('mic', 22));
  const panel = h('div', { class: 'emoji-panel', id: 'emoji-panel', hidden: true });
  const mention = h('div', { class: 'mention-pop', hidden: true });
  // Adelanta la corrección cuando haces una pausa al escribir (así al enviar ya está lista y el mensaje sale al instante)
  let fixT = 0; const fixSoon = () => { clearTimeout(fixT); fixT = setTimeout(() => import('../../shared/autofix.js').then(f => f.prefetch(ta.value.trim(), { e2e: isE2E(c) })).catch(() => {}), 900); };
  const updateBtn = () => { const has = ta.value.trim().length > 0 || editing; sendB.innerHTML = ''; sendB.append(icon(has ? (editing ? 'check' : 'send') : 'mic', 22)); sendB.classList.toggle('mic', !has); sendB.setAttribute('aria-label', has ? 'Enviar' : 'Grabar nota de voz'); };
  ta.addEventListener('input', () => {
    ta.style.height = 'auto'; ta.style.height = Math.min(Math.max(150, innerHeight * 0.4), ta.scrollHeight) + 'px'; wrap.classList.toggle('typing', !!ta.value); updateBtn(); if (ta.value) sendTyping('text');
    saveDraft(c.id, ta.value); if (!quickCheck(mention)) mentionCheck(c, mention);
    predSoon(); fixSoon();
  });
  ta.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && (S.prefs.enterSend !== false) && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); submit(); }
    if (e.key === 'Escape') { if (editing || reply) { clearExtra(); } }
    if (e.key === 'ArrowUp' && !ta.value) { const last = [...(S.msgs.get(c.id) || [])].reverse().find(m => m.sender_id === S.user.id && m.kind === 'text' && !m.deleted_for_all && Date.now() - new Date(m.created_at) < 15 * 60e3); if (last) { e.preventDefault(); setEdit(last); } }
  });
  ta.addEventListener('paste', e => { const files = [...(e.clipboardData?.files || [])]; if (files.length) { e.preventDefault(); attachFiles(files, null, 'portapapeles'); } });
  const submit = async (chosenFx) => {
    const text = ta.value.trim();
    if (!text) return;
    if (editing) {
      const m = editing; clearExtra(); ta.value = ''; updateBtn();
      try {
        const { autofix, setOrig, delOrig } = await import('../../shared/autofix.js');
        const fx = await autofix(text, { e2e: isE2E(c) }); const nt = fx.text;
        const enc = isE2E(c) ? await encryptFor(c.id, text, m.meta, m.media?.thumb) : null;
        await rpc('edit_message', { p_id: m.id, p_body: enc ? null : nt, p_enc: enc, p_meta: null });
        m.body = nt; m.edited_at = new Date().toISOString(); if (fx.orig) setOrig(m.id, fx.orig); else delOrig(m.id); renderMsgs();
      } catch (e) { toast(e.message); }
      return;
    }
    const r = reply; clearExtra(); ta.value = ''; ta.style.height = 'auto'; updateBtn(); saveDraft(c.id, '');
    _pred().then(P => { P.learn(text); predRefresh?.(); });
    // Efecto de pantalla: elegido con «Enviar con efecto» o automático por palabra/emoji; viaja dentro del mensaje (cifrado en chats directos)
    const fx = typeof chosenFx === 'string' && FX_BY_ID[chosenFx] ? chosenFx : (fxOn() && fxPrefs().auto ? autoFx(text) : null);
    if (fx) playFx(fx, { from: 'send' });
    let meta = r ? { rq: { sender_id: r.sender_id, kind: r.kind, body: (r.body || '').slice(0, 200) } } : null;
    if (fx) meta = { ...(meta || {}), fx };
    const lp = await linkPreview(text);
    const wantIA = iaMention(text) && await iaConsent();
    if (iaMention(text) && !wantIA) toast('IA DUNA no responderá: primero acepta el uso de IA DUNA.', 5000);
    let sent = null;
    try { sent = await sendMessage(c.id, { kind: 'text', body: text, reply_to: r?.id || null, meta: lp ? { ...(meta || {}), lp } : meta, fix: true }); } catch (e) { toast('No se envió: ' + e.message); }
    if (sent && wantIA) iaReplyInChat(c, sent.body ? sent : { ...sent, body: text }).catch(e => toast('IA DUNA no pudo responder: ' + e.message, 8000));
    else if (!sent && wantIA) toast('Tu mensaje no se envió, así que IA DUNA no respondió. Reintenta el envío.', 6000);
  };
  // El botón Enviar no roba el foco: así el teclado sigue abierto y el chat no "se cierra" al enviar (como en cualquier app de mensajería)
  sendB.addEventListener('pointerdown', e => { if (document.activeElement === ta) e.preventDefault(); });
  sendB.addEventListener('mousedown', e => { if (document.activeElement === ta) e.preventDefault(); });
  sendB.addEventListener('click', e => { e.preventDefault(); const keep = document.activeElement === ta; if (ta.value.trim() || editing) { submit(); if (keep) ta.focus({ preventScroll: true }); } else startVoice(c, wrap); });
  const fxMenu = () => import('../fx/picker.js').then(m => m.fxPicker({ preview: id => playFx(id, { from: 'preview' }), onSend: id => { if (ta.value.trim()) { submit(id); } } }));
  const schedMenu = e => { e.preventDefault(); if (editing) return; const has = !!ta.value.trim(); menu([has ? { icon: 'sparkle', label: 'Enviar con efecto…', action: fxMenu } : null, { icon: 'calendar', label: 'Programar mensaje', action: () => scheduleSheet(c, ta.value.trim(), reply) }].filter(Boolean), sendB); };
  sendB.addEventListener('contextmenu', schedMenu);
  let lpT; sendB.addEventListener('touchstart', e => { if (!ta.value.trim()) return; lpT = setTimeout(() => schedMenu(e), 550); }, { passive: true });
  ['touchend', 'touchmove'].forEach(ev => sendB.addEventListener(ev, () => clearTimeout(lpT), { passive: true }));
  const emojiB = btn('smile', 'Emojis, stickers y GIF', () => { panel.hidden = !panel.hidden; if (!panel.hidden) drawPanel(panel, c); }); emojiB.classList.add('emoji-btn');
  // Un solo botón "+" agrupa adjuntos, cámara e IA DUNA: el cuadro de texto ocupa casi todo el ancho
  const attachB = btn('plus', 'Adjuntar', () => attachMenu(c)); attachB.classList.add('plus-btn');
  const sugBox = h('div', { id: 'ia-sugbox' });
  const predBox = h('div', { class: 'pred-bar', id: 'pred-bar', role: 'toolbar', 'aria-label': 'Sugerencias de IA DUNA' });
  // IA DUNA predictiva (en el teléfono, sin cuota): completa palabras, propone la siguiente, respuestas rápidas y recordatorios
  let predQ = 0;
  const predSoon = () => { if (predQ) return; predQ = requestAnimationFrame(() => { predQ = 0; paintPred(); }); };
  const pick = (fn) => e => { e.preventDefault(); fn(); ta.focus({ preventScroll: true }); ta.dispatchEvent(new Event('input')); };
  const paintPred = async () => {
    if (!wrap.isConnected && predBox.childElementCount) return;
    const P = await _pred(); const v = ta.value, before = v.slice(0, ta.selectionStart ?? v.length);
    const chips = [];
    if (editing) { predBox.replaceChildren(); return; }
    if (v.trim()) {
      const rem = P.detectReminder(v);
      if (rem) chips.push(h('button', { class: 'chip pred rem', type: 'button', onpointerdown: e => e.preventDefault(), onclick: () => remind(v.trim(), rem) }, '⏰ Recordar ' + rem.label));
      for (const s of P.predict(before)) chips.push(h('button', { class: 'chip pred', type: 'button', onpointerdown: e => e.preventDefault(), onclick: pick(() => {
        const pos = ta.selectionStart ?? v.length; const start = pos - s.partial.length; ta.value = v.slice(0, start) + s.word + ' ' + v.slice(pos); ta.selectionStart = ta.selectionEnd = start + s.word.length + 1; }) }, s.word));
    } else {
      const list = S.msgs.get(c.id) || []; const last = list[list.length - 1];
      if (last && last.sender_id !== S.user.id && last.sender_id && !last.deleted_for_all && Date.now() - new Date(last.created_at) < 36e5 * 24) {
        const rem = last.body && P.detectReminder(last.body);
        if (rem) chips.push(h('button', { class: 'chip pred rem', type: 'button', onclick: () => remind(last.body, rem) }, '⏰ Recordar ' + rem.label));
        for (const s of P.smartReplies(last)) chips.push(h('button', { class: 'chip pred', type: 'button', onpointerdown: e => e.preventDefault(), onclick: pick(() => { ta.value = s; }) }, s));
        if (S.prefs?.ia?.replies !== false) chips.push(h('button', { class: 'chip pred ia-more', type: 'button', title: 'Más respuestas con IA DUNA (usa tu cuota)', onclick: () => { predBox.replaceChildren(); showSuggestions(c); } }, '✦ Más'));
      }
    }
    predBox.replaceChildren(...(chips.length ? [h('span', { class: 'pred-ia', title: 'IA DUNA en tu teléfono: aprende solo de lo que escribes y no sale de este dispositivo', 'aria-hidden': 'true' }, '✦'), ...chips] : []));
  };
  const remind = async (text, rem) => {
    const N = await import('../miniapps/apps/notas.js');
    await N.addReminder((chatTitle(c) ? chatTitle(c) + ': ' : '') + text, rem.at);
    toast('⏰ Te recuerdo ' + rem.label + ' · está en Notas y recordatorios'); predBox.querySelector('.rem')?.remove();
  };
  predRefresh = () => predSoon();
  ta.addEventListener('click', predSoon); ta.addEventListener('focus', predSoon);
  (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => _pred().then(P => { P.learnFrom(S.msgs.get(c.id)); predSoon(); }));
  wrap.append(panel, mention, predBox, sugBox, extra, h('div', { class: 'comp-row' }, attachB, h('div', { class: 'comp-box' }, ta, emojiB), sendB));
  const draft = localStorage.getItem('duna-draft:' + c.id); if (draft) { ta.value = draft; setTimeout(() => ta.dispatchEvent(new Event('input')), 0); }
  updateBtn();
  return wrap;
}
// Menú de IA DUNA (botón ✦ del encabezado del chat y opción "IA DUNA" del menú +)
export function iaMenu(c, anchor) {
  const t = ta?.value.trim();
  const rw = (style, label, ic) => ({ icon: ic, label, action: async () => { const old = ta.value; ta.disabled = true; try { const r = await iaRewrite(old, style); if (r) { ta.value = r; ta.dispatchEvent(new Event('input')); } } catch (er) { toast(er.message); } ta.disabled = false; ta.focus(); } });
  menu([
    { icon: 'sparkle', label: 'Sugerir respuestas', action: () => showSuggestions(c) },
    ...(t ? [rw('corregir', 'Corregir ortografía', 'check'), rw('formal', 'Más formal', 'edit'), rw('amable', 'Más amable', 'smile'), rw('corto', 'Más corto', 'edit'), rw('divertido', 'Más divertido', 'smile'), rw('ingles', 'Traducir al inglés', 'globe')] : []),
    { icon: 'chat', label: 'Preguntar a IA DUNA en el chat (@IA)', action: () => askInChat() },
    { icon: 'news', label: 'Resumir con IA DUNA', action: () => import('../ia/ia.js').then(m => m.iaSummary(c)) },
  ], anchor);
}
export function askInChat(m) { if (m) setReply(m); if (!ta) return; if (!/^@IA\b/i.test(ta.value)) ta.value = '@IA ' + ta.value.replace(/^\s+/, ''); ta.focus(); ta.selectionStart = ta.selectionEnd = ta.value.length; ta.dispatchEvent(new Event('input')); }
// Sugerencias de respuesta de IA DUNA (no se guardan; tocar una la pone en el cuadro de texto)
export async function showSuggestions(c) {
  const x = $('#ia-sugbox'); if (!x || !ta) return;
  x.innerHTML = ''; const box = h('div', { class: 'ia-sugs' }, iaAvatar(22), h('span', { class: 'ia-dots' }, h('i'), h('i'), h('i')), btn('x', 'Cerrar sugerencias', () => { x.innerHTML = ''; }));
  x.append(box);
  try {
    const arr = await iaSuggest(c); if (!arr) { x.innerHTML = ''; return; }
    if (!box.isConnected) return;
    box.innerHTML = ''; box.append(iaAvatar(22), ...arr.map(s => h('button', { class: 'chip ia-sug', onclick: () => { ta.value = s; x.innerHTML = ''; ta.focus(); ta.dispatchEvent(new Event('input')); } }, s)), btn('x', 'Cerrar sugerencias', () => { x.innerHTML = ''; }));
    if (!arr.length) { x.innerHTML = ''; toast('IA DUNA no tiene sugerencias ahora'); }
  } catch (e) { x.innerHTML = ''; toast(e.message); }
}
const saveDraft = debounce((id, v) => v ? localStorage.setItem('duna-draft:' + id, v) : localStorage.removeItem('duna-draft:' + id), 400);
function clearExtra() { reply = null; editing = null; const x = $('#comp-extra'); if (x) x.innerHTML = ''; }
export function setReply(m) {
  editing = null; reply = m; const x = $('#comp-extra'); if (!x) return; x.innerHTML = '';
  x.append(h('div', { class: 'reply-bar' }, quoteBlock(m), btn('x', 'Cancelar respuesta', clearExtra)));
  ta?.focus();
}
export function setEdit(m) {
  reply = null; editing = m; const x = $('#comp-extra'); if (!x) return; x.innerHTML = '';
  x.append(h('div', { class: 'reply-bar edit' }, h('div', { class: 'quote' }, h('div', null, h('b', null, 'Editar mensaje'), h('span', null, previewText(m).slice(0, 120)))), btn('x', 'Cancelar edición', () => { clearExtra(); ta.value = ''; ta.dispatchEvent(new Event('input')); })));
  ta.value = m.body || ''; ta.dispatchEvent(new Event('input')); ta.focus();
}
function quickCheck(pop) {
  const v = ta.value; const m = v.match(/^\/([a-z0-9_]*)$/i);
  if (!m || !QUICK_REPLIES.length) return false;
  const arr = QUICK_REPLIES.filter(q => q.shortcut.startsWith(m[1].toLowerCase())).slice(0, 6);
  pop.innerHTML = ''; pop.hidden = !arr.length;
  for (const q of arr) pop.append(h('button', { class: 'qr-pick', dataset: { qr: q.shortcut }, onclick: () => { ta.value = q.body; pop.hidden = true; ta.focus(); ta.dispatchEvent(new Event('input')); } }, icon('bolt', 18), h('b', null, '/' + q.shortcut), h('small', null, q.body.slice(0, 60))));
  return arr.length > 0;
}
function mentionCheck(c, pop) {
  const before = ta.value.slice(0, ta.selectionStart); const mm = before.match(/@([a-z0-9_.]*)$/i);
  if (!mm) { pop.hidden = true; return; }
  const q = mm[1].toLowerCase();
  const iaOpt = 'ia'.startsWith(q) || 'ia duna'.startsWith(q);
  const mem = c.type === 'direct' ? [] : [...(S.members.get(c.id)?.keys() || [])].filter(u => u !== S.user.id).map(u => S.profiles.get(u)).filter(p => p && (p.username.includes(q) || p.display_name.toLowerCase().includes(q))).slice(0, 6);
  pop.innerHTML = ''; pop.hidden = !mem.length && !iaOpt;
  if (iaOpt) pop.append(h('button', { class: 'ia-mention', onclick: () => { const pos = ta.selectionStart; ta.value = before.replace(/@([a-z0-9_.]*)$/i, '@IA ') + ta.value.slice(pos); pop.hidden = true; ta.focus(); ta.dispatchEvent(new Event('input')); } }, iaAvatar(28), h('b', null, 'IA DUNA'), h('small', null, '@IA · responde en el chat')));
  for (const p of mem) pop.append(h('button', { onclick: () => { const pos = ta.selectionStart; ta.value = before.replace(/@([a-z0-9_.]*)$/i, '@' + p.username + ' ') + ta.value.slice(pos); pop.hidden = true; ta.focus(); ta.dispatchEvent(new Event('input')); } }, avatar(p, 28), h('b', null, p.display_name), h('small', null, '@' + p.username)));
}

// ===== Panel de emojis / stickers / GIF =====
function drawPanel(panel, c) {
  panel.innerHTML = '';
  const tabs = h('div', { class: 'ep-tabs' }); const body = h('div', { class: 'ep-body' });
  const show = (t) => {
    tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); body.innerHTML = '';
    if (t === 'emoji') {
      for (const [k, v0] of Object.entries(EMOJI)) { const v = k === 'Recientes' ? recentEmoji() : v0; if (!v.length) continue;
        body.append(h('h4', null, k), h('div', { class: 'eg' }, v.map(e => h('button', { onclick: () => { insertAtCursor(e); recentEmoji(e); } }, e)))); }
    } else if (t === 'sticker') {
      const mine = h('div', { class: 'sg my-stk', id: 'my-stk' });
      import('../personal/personal.js').then(P => {
        const fill = sent => { if (sent) { panel.hidden = true; clearExtra(); } mine.innerHTML = '';
          mine.append(h('button', { class: 'stk-new', id: 'stk-new', title: 'Crear sticker con una foto', onclick: () => P.stickerMaker(c, fill) }, icon('camera', 22), h('small', null, 'Con foto')),
            h('button', { class: 'stk-new', id: 'stk-draw', title: 'Dibujar un sticker', onclick: () => P.drawSheet(c, { asSticker: true, onDone: fill }) }, icon('edit', 22), h('small', null, 'Dibujar')));
          for (const u of P.myStickers()) mine.append(h('button', { class: 'my-s', title: 'Enviar (mantén presionado para quitar)', onclick: () => { panel.hidden = true; P.sendSticker(c.id, u, reply?.id).catch(e => toast(e.message)); clearExtra(); },
            oncontextmenu: e => { e.preventDefault(); if (confirm('¿Quitar este sticker de «Mis stickers»?')) { P.removeSticker(u); fill(); } } }, h('img', { src: u, alt: 'Mi sticker' })));
        }; fill(); });
      body.append(h('h4', null, 'Mis stickers'), mine, h('h4', null, 'DUNA'), h('div', { class: 'sg' }, Object.entries(STICKERS).map(([id, s]) => h('button', { title: s.label, onclick: () => { panel.hidden = true; import('../fx/packs.js').then(Pk => { const fx = fxOn() ? Pk.LEGACY_FX[id] : null; if (fx) playFx(fx, { from: 'send' }); sendMessage(c.id, { kind: 'sticker', meta: fx ? { id, label: s.label, fx } : { id, label: s.label }, reply_to: reply?.id }).catch(e => toast(e.message)); clearExtra(); }); } }, h('img', { src: stickerUrl(id), alt: s.label })))));
      const pkSlot = h('div', { id: 'pk-slot' }); body.prepend(pkSlot);
      import('../fx/stickerpanel.js').then(PP => {
        const send = (st, fxId) => { panel.hidden = true; const fx = fxOn() ? (fxId || st.fx) : null; if (fx) playFx(fx, { from: 'send', stk: st.id }); sendMessage(c.id, { kind: 'text', body: st.e, meta: fx ? { stk: st.id, fx } : { stk: st.id }, reply_to: reply?.id }).catch(e => toast(e.message)); clearExtra(); };
        pkSlot.append(PP.packPanel({ onSend: st => send(st), onPick: st => import('../fx/picker.js').then(m => m.fxPicker({ title: st.label + ' · efecto', current: st.fx, preview: id => playFx(id, { from: 'preview' }), onSend: id => send(st, id) })) }));
      });
    } else {
      const q = h('input', { type: 'search', class: 'gif-q', placeholder: 'Buscar GIF (hola, jaja, gracias, cumple…)', 'aria-label': 'Buscar GIF' });
      const grid = h('div', { class: 'gg', id: 'gif-grid' });
      const draw = () => { grid.innerHTML = ''; const ids = searchGifs(q.value); if (!ids.length) grid.append(h('p', { class: 'muted' }, 'Sin resultados')); for (const id of ids) grid.append(h('button', { title: id, dataset: { gif: id }, onclick: () => { panel.hidden = true; sendMessage(c.id, { kind: 'gif', meta: { cat: id }, reply_to: reply?.id }).catch(e => toast(e.message)); clearExtra(); } }, h('img', { src: gifUrl(id), alt: id, loading: 'lazy' }))); };
      q.addEventListener('input', debounce(draw, 120)); draw();
      body.append(q, grid, h('div', { class: 'gif-up' }, h('button', { class: 'btn ghost sm', onclick: () => pickFiles('image/gif') }, 'Enviar un GIF desde mi dispositivo (máx. 4 MB)')),
        h('p', { class: 'fine' }, 'Catálogo animado propio de DUNA: no usa proveedores externos ni ocupa almacenamiento.'));
    }
  };
  [['emoji', '😊 Emoji'], ['sticker', '✨ Stickers'], ['gif', 'GIF']].forEach(([t, l]) => tabs.append(h('button', { dataset: { t }, onclick: () => show(t) }, l)));
  panel.append(tabs, body); show('emoji');
}
function insertAtCursor(t) { const s = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, s) + t + ta.value.slice(ta.selectionEnd ?? s); ta.selectionStart = ta.selectionEnd = s + t.length; ta.dispatchEvent(new Event('input')); }

// ===== Adjuntos =====
function attachMenu(c) {
  let s;
  const it = (ic, label, cls, fn) => h('button', { class: 'att-item ' + cls, onclick: () => { s.close(); s.el.remove(); fn(); } }, h('span', { class: 'att-ic' }, icon(ic, 24)), h('span', null, label));
  const items = [
    it('image', 'Fotos y videos', 'c1', () => pickFiles('image/*,video/*', false, null, 'galeria')),
    it('camera', 'Cámara', 'c2', () => pickFiles('image/*,video/*', true, null, 'camara')),
    it('doc', 'Documento', 'c3', () => pickFiles('*/*', false, 'document', 'documento')),
    it('headphones', 'Audio', 'c4', () => pickFiles('audio/*', false, 'audio', 'audio')),
    it('location', 'Ubicación', 'c5', () => locationSheet(c)),
    it('user', 'Contacto', 'c6', () => contactSheet(c)),
    c.type !== 'channel' || ['owner', 'admin'].includes(c.my_role) ? it('poll', 'Encuesta', 'c7', () => pollSheet(c)) : null,
    it('calendar', 'Programar', 'c8', () => scheduleSheet(c, ta?.value.trim() || '', reply)),
    it('edit', 'Dibujo', 'c9', () => import('../personal/personal.js').then(m => m.drawSheet(c))),
    it('sparkle', 'IA DUNA', 'ia', () => iaMenu(c, $('#composer .plus-btn'))),
  ];
  s = sheet('Compartir', h('div', { class: 'att-grid' }, items));
}
function pickFiles(accept, capture, as, src = 'galeria') {
  const inp = h('input', { type: 'file', accept, multiple: !capture, style: { display: 'none' } });
  if (capture) inp.setAttribute('capture', 'environment');
  inp.onchange = () => { attachFiles([...inp.files], as, src); inp.remove(); };
  document.body.append(inp); inp.click();
}
export async function attachFiles(files, as, src = 'otra-app') {
  const c = S.chats.get(S.current); if (!c || !files.length) return;
  const items = files.slice(0, 10).map(f => ({ src, file: f, kind: as || (f.type === 'image/gif' ? 'gif' : f.type.startsWith('image/') ? 'image' : f.type.startsWith('video/') ? 'video' : f.type.startsWith('audio/') ? 'audio' : 'document') }));
  for (const it of items) { if (it.file.size > (LIMITS[it.kind] || LIMITS.document) && it.kind !== 'image' && !(it.kind === 'video' && it.file.size < 600 * 1048576)) { toast(`“${it.file.name}” supera ${fmtSize(LIMITS[it.kind] || LIMITS.document)}`); return; } }
  const visual = items.every(i => ['image', 'video', 'gif'].includes(i.kind));
  let s; const cap = h('textarea', { rows: 2, placeholder: 'Añade un comentario…', maxlength: 2000 });
  const vo = h('input', { type: 'checkbox', id: 'vo-toggle' }); const hd = h('input', { type: 'checkbox', id: 'hd-toggle' });
  const go = h('button', { class: 'btn primary', id: 'att-send' }, icon('send', 18), ' Enviar');
  const note = h('p', { class: 'fine att-note' });
  const prev = h('div', { class: 'att-prev' + (items.length > 1 ? ' multi' : '') });
  const draw = () => {
    prev.innerHTML = '';
    items.forEach((it, k) => {
      it._u ||= URL.createObjectURL(it.file);
      const el = it.kind === 'image' || it.kind === 'gif' ? h('img', { src: it._u, alt: '', decoding: 'async' }) : it.kind === 'video' ? h('video', { src: it._u + '#t=0.1', muted: true, controls: items.length === 1, playsInline: true, preload: 'metadata' }) : h('div', { class: 'doc' }, h('span', { class: 'doc-ic' }, (it.file.name.split('.').pop() || 'DOC').slice(0, 4).toUpperCase()), h('span', { class: 'doc-info' }, h('b', null, it.file.name), h('small', null, fmtSize(it.file.size))));
      prev.append(h('div', { class: 'att-cell' }, el, it.kind === 'video' ? h('span', { class: 'att-sz' }, fmtSize(it.file.size)) : null,
        items.length > 1 ? btn('x', 'Quitar ' + it.file.name, () => { URL.revokeObjectURL(it._u); items.splice(k, 1); if (!items.length) return s.close(); draw(); }) : null));
    });
    const big = items.filter(i => i.kind === 'video' && i.file.size > 8e6);
    note.textContent = big.length ? (big[0].file.size > LIMITS.video ? `Video de ${fmtSize(big[0].file.size)} (máx. ${fmtSize(LIMITS.video)}): DUNA lo comprime en tu teléfono a 720p antes de enviarlo; tarda más o menos lo que dura el video.` : `Video de ${fmtSize(big[0].file.size)}: con datos móviles puede tardar un poco.`) : '';
    go.lastChild.textContent = items.length > 1 ? ` Enviar ${items.length}` : ' Enviar';
  };
  draw();
  go.onclick = () => {
    const caption = cap.value.trim(); const r = reply; clearExtra(); s.close();
    // Cada archivo aparece al instante en el chat con su barra de progreso; la subida sigue en segundo plano
    items.forEach((it, i) => sendFile(c.id, it, { caption: i === 0 ? caption : '', viewOnce: vo.checked, hd: hd.checked, replyTo: i === 0 ? r?.id : null }).catch(e => toast('No se pudo enviar ' + it.file.name + ': ' + e.message)));
  };
  s = sheet(items.length > 1 ? `Enviar ${items.length} archivos` : 'Enviar archivo', h('div', { class: 'form' }, prev, note,
    visual ? h('div', { class: 'att-opts' }, h('label', { class: 'switch' }, vo, h('span', null, icon('eye1', 16), ' Ver una vez')), items.some(i => i.kind === 'image') ? h('label', { class: 'switch' }, hd, h('span', null, 'Calidad HD (más peso)')) : null) : null,
    cap, go), { wide: true });
}

// ===== Cola de subidas: 2 a la vez, con progreso, cancelar y reintentar =====
const upQ = []; let upRun = 0;
function enqueue(job) { return new Promise((res, rej) => { upQ.push({ job, res, rej }); pump(); }); }
function pump() { while (upRun < 2 && upQ.length) { const { job, res, rej } = upQ.shift(); upRun++; job().then(res, rej).finally(() => { upRun--; pump(); }); } }
export function setUpProgress(m, p) {
  m._up = { ...(m._up || {}), p };
  const el = document.querySelector(`[data-id="${m.id}"] .up-ring`); if (el) { el.classList.remove('spin'); el.style.setProperty('--p', Math.round(p * 100)); el.dataset.p = Math.round(p * 100) + '%'; }
}
export async function sendFile(chatId, it, { caption = '', viewOnce = false, hd = false, replyTo = null } = {}) {
  const f = it.file, kind = it.kind;
  const client_id = crypto.randomUUID();
  const local = { id: 'tmp-' + client_id, client_id, chat_id: chatId, sender_id: S.user.id, kind, body: caption || null, meta: null,
    media: { name: f.name, mime: f.type, size: f.size }, reply_to: replyTo, view_once: viewOnce && ['image', 'video'].includes(kind),
    created_at: new Date().toISOString(), _pending: true, _dec: true, _up: { p: 0, st: 'prep' } };
  if (kind === 'video' || kind === 'audio') local._localUrl = it._u || URL.createObjectURL(f);
  if (!S.msgs.has(chatId)) S.msgs.set(chatId, []);
  S.msgs.get(chatId).push(local); emit('msgs', chatId);
  let prep = null;
  const run = async () => {
    const ctrl = new AbortController(); local._up = { p: 0, st: 'up', ctrl }; local._failed = false; emit('rerender', local.id);
    try {
      if (!prep) {
        let blob = f, pv = null; const media = { name: f.name, mime: f.type || 'application/octet-stream', src: it.src || null };
        if (kind === 'image') { const r = await compressImage(f, hd ? 2560 : 1600, hd ? 0.85 : 0.72); blob = r.blob; pv = r.pv; Object.assign(media, { w: r.w, h: r.h, thumb: r.thumb, mime: blob.type }); if (blob.size > LIMITS.image) throw new Error('Imagen demasiado grande');
          local._localUrl = URL.createObjectURL(blob); local._localPv = pv ? URL.createObjectURL(pv) : local._localUrl; }
        else if (kind === 'video') {
          // La miniatura es opcional: si falla (HEVC, tiempo), el video se envía igual
          const v = await videoInfo(f).catch(() => ({})); pv = v.pv || null;
          let thumb = null; try { thumb = v.poster ? await shrinkDataUrl(v.poster) : v.thumb || null; } catch { thumb = v.thumb || null; }
          Object.assign(media, { w: v.w || 0, h: v.h || 0, dur: v.dur || 0, thumb }); if (pv) local._localPv = URL.createObjectURL(pv);
          if (f.size > LIMITS.video) {
            // Videos de cámara (30 s en 1080p/4K pesan 40–200 MB): se comprimen en el teléfono a 720p antes de subir
            local._up = { p: 0, st: 'zip', ctrl }; emit('rerender', local.id);
            try { blob = await compressVideo(f, { signal: ctrl.signal, onprogress: x => setUpProgress(local, x * 0.5) }); }
            catch (e) { if (e.name === 'AbortError') throw e; throw new Error(`Video de ${fmtSize(f.size)} (máx. ${fmtSize(LIMITS.video)}). ${e.message}`); }
            media.mime = blob.type; media.name = blob.name; media.zip = { from: f.size }; if (media.w && media.h && Math.min(media.w, media.h) > 720) { const k = 720 / Math.min(media.w, media.h); media.w = Math.round(media.w * k); media.h = Math.round(media.h * k); }
            local._up = { p: 0.5, st: 'up', ctrl }; emit('rerender', local.id);
          }
        }
        else if (kind === 'gif') { const r = await compressImage(f, 64, 0.5); Object.assign(media, { w: r.w * 10, h: r.h * 10, thumb: r.thumb }); const b = await createImageBitmap(f).catch(() => null); if (b) { media.w = b.width; media.h = b.height; } local._localUrl = URL.createObjectURL(f); }
        else if (kind === 'audio') { media.dur = await audioDuration(f); }
        else if (kind === 'document' && /pdf/i.test(f.type + f.name)) { media.pages = await pdfPages(f).catch(() => null); }
        prep = { blob, pv, media };
        Object.assign(local.media, media); emit('rerender', local.id);
      }
      const { blob, pv, media } = prep;
      const tot = blob.size + (pv?.size || 0); let a = 0, b = 0; const z0 = media.zip ? 0.5 : 0; const tick = () => setUpProgress(local, z0 + (1 - z0) * (a * blob.size + b * (pv?.size || 0)) / tot);
      const [up, upv] = await Promise.all([
        uploadXHR(chatId, blob, f.name, { signal: ctrl.signal, onprogress: x => { a = x; tick(); } }),
        pv ? uploadXHR(chatId, pv, 'pv.webp', { signal: ctrl.signal, onprogress: x => { b = x; tick(); } }) : null]);
      const full = { ...media, ...up };
      if (upv) { full.pv = upv.path; full.pv_size = upv.size; }
      local._up = { p: 1, st: 'send' };
      return await sendMessage(chatId, { kind, body: caption || null, media: full, view_once: local.view_once, reply_to: replyTo, local, fix: true });
    } catch (e) {
      if (e.name === 'AbortError') { const arr = S.msgs.get(chatId) || []; const k = arr.indexOf(local); if (k >= 0) arr.splice(k, 1); emit('msgs', chatId); return null; }
      local._failed = true; local._error = humanErr(e, f, kind); local._up = { p: 0, st: 'err', err: local._error }; emit('rerender', local.id); throw e;
    }
  };
  local._retry = () => enqueue(run).catch(e => toast(e.message));
  local._cancel = () => { if (local._up?.ctrl) local._up.ctrl.abort(); else { local._up = { ...local._up, ctrl: { abort() {} } }; const arr = S.msgs.get(chatId) || []; const k = arr.indexOf(local); if (k >= 0) arr.splice(k, 1); emit('msgs', chatId); local._dead = true; } };
  return enqueue(() => local._dead ? Promise.resolve(null) : run());
}
function humanErr(e, f, kind) {
  const m = String(e?.message || e || '');
  if (/allocation|out of memory|RangeError|NotReadable|could not be read/i.test(m + e?.name)) return `No se pudo leer el ${kind === 'video' ? 'video' : 'archivo'} (${fmtSize(f.size)}): el teléfono se quedó sin memoria`;
  if (/supera el límite|413|exceed/i.test(m)) return `Pesa ${fmtSize(f.size)} y el máximo es ${fmtSize(LIMITS[kind] || LIMITS.document)}`;
  return m.slice(0, 140);
}
async function shrinkDataUrl(d, max = 160, q = 0.55) { const img = new Image(); img.src = d; await img.decode(); const c = document.createElement('canvas'); const s = Math.min(1, max / Math.max(img.width, img.height)); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); }

// ===== Nota de voz =====
async function startVoice(c, wrap) {
  if (rec) return;
  rec = new VoiceRecorder();
  try { await rec.start(); } catch (e) { rec = null; return toast('No hay acceso al micrófono: ' + e.message); }
  const time = h('b', { class: 'rec-time' }, '0:00'); const lvl = h('div', { class: 'rec-wave' });
  const bar = h('div', { class: 'rec-bar', id: 'rec-bar' },
    btn('trash', 'Descartar', () => { rec.cancel(); rec = null; bar.remove(); clearInterval(t); }),
    h('span', { class: 'rec-dot' }), time, lvl,
    btn('pause', 'Pausar', e => { const b = e.currentTarget; if (rec.rec.state === 'recording') { rec.pause(); b.innerHTML = ''; b.append(icon('mic')); } else { rec.resume(); b.innerHTML = ''; b.append(icon('pause')); } }),
    h('button', { class: 'send-btn', id: 'rec-send', 'aria-label': 'Enviar nota de voz', onclick: async () => {
      clearInterval(t); const r = rec; rec = null; bar.remove();
      const { blob, dur, wave } = await r.stop();
      if (dur < 0.6 || blob.size < 500) return toast('Nota de voz muy corta');
      try {
        const up = await uploadToChat(c.id, blob, 'nota.' + (blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm'));
        const rp = reply; clearExtra();
        await sendMessage(c.id, { kind: 'voice', media: { ...up, dur }, meta: { wave }, reply_to: rp?.id || null });
      } catch (e) { toast('No se envió la nota: ' + e.message); }
    } }, icon('send', 22)));
  rec.onlevel = v => { lvl.append(h('i', { style: { height: (3 + v * 26) + 'px' } })); while (lvl.children.length > 48) lvl.firstChild.remove(); };
  const t = setInterval(() => { if (!rec) return clearInterval(t); time.textContent = fmtDur(rec.elapsed); sendTyping('audio'); if (rec.elapsed > 900) $('#rec-send')?.click(); }, 300);
  wrap.append(bar);
}

// ===== Ubicación =====
const liveWatch = new Map();
function locationSheet(c) {
  if (!navigator.geolocation) return toast('Tu navegador no permite ubicación');
  let s;
  const share = (live) => {
    s.close(); toast('Obteniendo ubicación…');
    navigator.geolocation.getCurrentPosition(async pos => {
      const meta = { lat: +pos.coords.latitude.toFixed(6), lon: +pos.coords.longitude.toFixed(6), acc: Math.round(pos.coords.accuracy) };
      if (live) meta.live_until = new Date(Date.now() + live * 60e3).toISOString();
      try { const m = await sendMessage(c.id, { kind: 'location', meta }); if (live) startLive(m, live); } catch (e) { toast(e.message); }
    }, err => toast('No se pudo obtener la ubicación: ' + err.message), { enableHighAccuracy: true, timeout: 15000 });
  };
  s = sheet('Compartir ubicación', h('div', { class: 'form' },
    h('button', { class: 'btn primary', onclick: () => share(0) }, icon('location', 18), ' Enviar mi ubicación actual'),
    h('p', { class: 'muted' }, 'Ubicación en tiempo real (se actualiza mientras DUNA esté abierta):'),
    h('div', { class: 'row-btns' }, [15, 60, 480].map(m => h('button', { class: 'btn ghost', onclick: () => share(m) }, m < 60 ? m + ' min' : m / 60 + ' h')))));
}
function startLive(m, minutes) {
  const until = Date.now() + minutes * 60e3;
  const id = navigator.geolocation.watchPosition(async pos => {
    if (Date.now() > until) return stopLive(m);
    const meta = { ...m.meta, lat: +pos.coords.latitude.toFixed(6), lon: +pos.coords.longitude.toFixed(6), acc: Math.round(pos.coords.accuracy) };
    const last = liveWatch.get(m.id); if (last && Date.now() - last.t < 15000) return;
    liveWatch.set(m.id, { id, t: Date.now() });
    const enc = isE2E(S.chats.get(m.chat_id)) ? await encryptFor(m.chat_id, null, meta) : null;
    await rpc('update_message_meta', { p_id: m.id, p_enc: enc, p_meta: enc ? null : meta }).catch(() => {});
  }, () => {}, { enableHighAccuracy: true, maximumAge: 10000 });
  liveWatch.set(m.id, { id, t: 0 });
}
export async function stopLive(m) {
  const w = liveWatch.get(m.id); if (w) navigator.geolocation.clearWatch(w.id); liveWatch.delete(m.id);
  const meta = { ...m.meta, live_until: new Date().toISOString() };
  const enc = isE2E(S.chats.get(m.chat_id)) ? await encryptFor(m.chat_id, null, meta) : null;
  await rpc('update_message_meta', { p_id: m.id, p_enc: enc, p_meta: enc ? null : meta }).catch(e => toast(e.message));
  m.meta = meta; emit('rerender'); toast('Dejaste de compartir tu ubicación');
}

// ===== Contacto =====
async function contactSheet(c) {
  let s; const list = h('div', { class: 'list pick' });
  const { data: cts } = await sb.from('contacts').select('contact_id');
  const ids = new Set([...(cts || []).map(x => x.contact_id), ...[...S.chats.values()].filter(x => x.type === 'direct' && x.other_id).map(x => x.other_id)]);
  const people = [...ids].map(id => S.profiles.get(id)).filter(Boolean);
  const q = h('input', { type: 'search', placeholder: 'Buscar por nombre o @usuario', oninput: debounce(async () => {
    const v = q.value.trim(); if (v.length < 2) return draw(people);
    draw(await rpc('search_users', { q: v }));
  }, 250) });
  const draw = arr => { list.innerHTML = ''; for (const p of arr) list.append(h('button', { class: 'person', onclick: async () => {
    s.close(); await sendMessage(c.id, { kind: 'contact', meta: { user_id: p.id, name: p.display_name, username: p.username, avatar_path: p.avatar_path } }).catch(e => toast(e.message));
  } }, avatar(p, 40), h('div', null, h('b', null, p.alias || p.display_name), h('small', null, '@' + p.username)))); if (!arr.length) list.append(h('p', { class: 'muted' }, 'Busca a alguien por su usuario')); };
  draw(people);
  s = sheet('Compartir contacto', h('div', { class: 'form' }, q, list, h('button', { class: 'btn ghost', onclick: () => { s.close(); sendMessage(c.id, { kind: 'contact', meta: { user_id: S.user.id, name: S.me.display_name, username: S.me.username, avatar_path: S.me.avatar_path } }); } }, 'Compartir mi contacto')));
}

// ===== Encuesta =====
function pollSheet(c) {
  let s; const q = h('input', { placeholder: 'Pregunta', maxlength: 200 });
  const opts = h('div', { class: 'poll-opts' });
  const addOpt = (v = '') => { if (opts.children.length >= 12) return; const i = h('input', { placeholder: 'Opción ' + (opts.children.length + 1), maxlength: 100, value: v, oninput: () => { if (i === opts.lastChild && i.value) addOpt(); } }); opts.append(i); };
  addOpt(); addOpt();
  const multi = h('input', { type: 'checkbox', checked: true });
  s = sheet('Crear encuesta', h('div', { class: 'form' }, q, opts, h('label', { class: 'switch' }, multi, h('span', null, 'Permitir varias respuestas')),
    h('button', { class: 'btn primary', onclick: async () => {
      const o = [...opts.querySelectorAll('input')].map(i => i.value.trim()).filter(Boolean);
      if (!q.value.trim() || o.length < 2) return toast('Escribe la pregunta y al menos 2 opciones');
      s.close(); await sendMessage(c.id, { kind: 'poll', meta: { q: q.value.trim(), o, multi: multi.checked } }).catch(e => toast(e.message));
    } }, 'Enviar encuesta')));
}

// ===== Vista previa de enlaces (función de servidor "vista-enlace") =====
export async function linkPreview(text) {
  const m = text.match(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)"']/); if (!m || S.prefs.linkPreview === false) return null;
  try {
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 7000);
    // Publicaciones de redes (YouTube, TikTok, Kick, Facebook, Instagram, X): tarjeta con reproductor oficial dentro de DUNA
    const soc = await import('../../shared/reader.js').then(r => r.socialOf(m[0]) && r.NETS[r.socialOf(m[0]).net] ? r.socialOf(m[0]).net : null).catch(() => null);
    const { data, error } = await sb.functions.invoke('vista-enlace', { body: { url: m[0], ...(soc ? { mode: 'social' } : {}) }, signal: ctrl.signal }); clearTimeout(t);
    if (soc && !error && data && !data.error) { let img = null; if (data.imageData) img = await shrinkDataUrl(data.imageData, 200, 0.5).catch(() => null); if (img && img.length > 9000) img = await shrinkDataUrl(data.imageData, 120, 0.45).catch(() => null); if (img && img.length > 9000) img = null;
      const generic = /^(instagram|facebook|tiktok|x)$/i.test((data.title || '').trim());
      return { url: m[0], net: soc, title: (!generic && data.title || '').slice(0, 120) || null, desc: (data.author || '').slice(0, 80) || null, img }; }
    if (soc) return { url: m[0], net: soc, title: null, desc: null, img: null };
    if (error || !data?.title) return null;
    let img = null;
    if (data.imageData) img = await shrinkDataUrl(data.imageData, 200, 0.5).catch(() => null);
    if (img && img.length > 8000) img = await shrinkDataUrl(data.imageData, 120, 0.45).catch(() => null);
    if (img && img.length > 8000) img = null;
    return { url: m[0], title: data.title.slice(0, 120), desc: (data.description || '').slice(0, 200) || null, img };
  } catch { return null; }
}
