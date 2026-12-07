// MATI en vivo · modo llamada (manos libres): hablas y MATI responde enseguida, como en una llamada.
// - Escucha continua:
//   · 'web': reconocimiento de voz del navegador (Chrome/Edge en Android y computador; Safari en iPhone/iPad), con subtítulos en vivo.
//   · 'vad': donde no hay reconocimiento (WebView de la app Android, Firefox): detector de voz por energía + grabación del turno;
//     el servidor lo transcribe y responde en la MISMA petición.
// - Fin de turno: silencio corto después de hablar (VAD / resultados finales). Vuelve a escuchar solo cuando MATI termina de hablar.
// - Interrumpir (barge-in): si hablas mientras MATI habla, se calla al instante (voz-control.js: el único canal de voz de DUNA)
//   y te escucha. Para no confundir su propia voz con la tuya (eco), el reconocimiento se pausa mientras ella habla y la
//   interrupción usa un umbral que se adapta al nivel del eco (mejor con audífonos).
// - Respuesta en streaming: se muestra y se empieza a decir desde la primera frase (corta), y la segunda parte se prepara mientras suena.
import { h, icon, toast } from '../../shared/ui.js';
import { S } from '../../services/state.js';
import { sb, SB_URL, SB_KEY } from '../../services/sb.js';
import { createAvatar } from './avatar.js';
import * as V from '../ia/voz-control.js';

// ===== Petición en streaming a la función `mati` (la usa también el chat escrito) =====
export async function matiStream(body, { onDelta, onHeard, signal } = {}) {
  if (navigator.onLine === false) throw new Error('Sin conexión a internet. Cuando vuelva la señal, aquí sigo.');
  const { data: { session } } = await sb.auth.getSession();
  const r = await fetch(SB_URL + '/functions/v1/mati', { method: 'POST', signal, headers: { Authorization: 'Bearer ' + (session?.access_token || ''), apikey: SB_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ me: S.me?.display_name || '', ...body, stream: true }) });
  if (!r.ok || !r.body) { let msg = 'Se me fue la señal un momento. ¿Me lo repites?'; try { const j = await r.json(); if (j?.error) msg = j.error; } catch {} throw new Error(msg); }
  const rd = r.body.getReader(); const dec = new TextDecoder(); let pend = '', done = null, fail = null;
  for (;;) {
    const { value, done: end } = await rd.read(); if (end) break;
    pend += dec.decode(value, { stream: true }); let k;
    while ((k = pend.indexOf('\n\n')) >= 0) {
      const line = pend.slice(0, k).replace(/^data: ?/, ''); pend = pend.slice(k + 2);
      let ev; try { ev = JSON.parse(line); } catch { continue; }
      if (ev.heard != null) onHeard?.(ev.heard);
      if (ev.d) onDelta?.(ev.d);
      if (ev.done) done = ev.done;
      if (ev.fail) fail = ev.fail;
    }
  }
  if (fail) { const e = new Error(fail.error || 'Se me fue la señal un momento. ¿Me lo repites?'); e.limit = fail.limit; throw e; }
  if (!done) throw new Error('Se me fue la señal un momento. ¿Me lo repites?');
  return done;
}

// Divide el texto que va llegando: la 1.ª frase sale sola (rápido); el resto se dice como una 2.ª parte
function splitter() {
  let buf = '', firstOut = false;
  return {
    push(d) { buf += d; if (firstOut) return null; const m = buf.match(/^([\s\S]{4,}?[.!?…])(\s+|$)/); if (m && (m[2] || buf.length > m[1].length)) { firstOut = true; const s = m[1]; buf = buf.slice(m[0].length); return s; } if (buf.length > 160) { const cut = buf.lastIndexOf(',', 140); if (cut > 30) { firstOut = true; const s = buf.slice(0, cut + 1); buf = buf.slice(cut + 1); return s; } } return null; },
    rest() { const r = buf.trim(); buf = ''; return r; },
    get started() { return firstOut; },
  };
}

export const engineOf = () => (window.SpeechRecognition || window.webkitSpeechRecognition) && !S.prefs.mati?.forceVad ? 'web' : (navigator.mediaDevices?.getUserMedia && window.MediaRecorder ? 'vad' : null);

/** Abre la llamada con MATI. ctx: { role, onTurn(userText, done), setRole(k) } */
export async function openCall(ctx = {}) {
  let engine = engineOf();
  if (!engine) { toast('Este dispositivo no permite hablar con MATI en vivo. Puedes mandarle notas de voz.', 4500); return; }
  if (document.getElementById('mati-call')) return;
  // precalentar: la función despierta y prepara el modelo mientras saludas
  fetch(SB_URL + '/functions/v1/mati', { method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: '{"mode":"ping"}' }).catch(() => {});
  try { speechSynthesis?.getVoices(); } catch {}
  V.stop('llamada');
  let role = ctx.role || 'compania', state = 'idle', muted = false, closed = false;
  const lat = []; let cur = null; // turno actual { t0, tText, tAudio }
  const av = createAvatar(Math.round(Math.min(240, innerWidth * 0.55, innerHeight * 0.42)), { mood: role === 'amigo' ? 'atenta' : 'tierna' });
  const status = h('div', { class: 'mc-status', id: 'mc-status', role: 'status', 'aria-live': 'polite' }, 'Conectando…');
  const you = h('p', { class: 'mc-you', id: 'mc-you' }), her = h('p', { class: 'mc-her', id: 'mc-her' }), srcs = h('div', { class: 'mc-src' }), helpBox = h('div');
  const lvl = h('div', { class: 'mc-level' }, h('i'));
  const timer = h('span', { class: 'mc-timer' }, '0:00');
  const muteB = h('button', { class: 'mc-btn', id: 'mc-mute', type: 'button', 'aria-label': 'Silenciar micrófono', onclick: () => setMute(!muted) }, icon('mic', 26), h('small', null, 'Silenciar'));
  const endB = h('button', { class: 'mc-btn end', id: 'mc-end', type: 'button', 'aria-label': 'Colgar', onclick: () => end() }, icon('phoneoff', 26), h('small', null, 'Colgar'));
  const roleB = h('button', { class: 'mc-btn', id: 'mc-role', type: 'button', 'aria-label': 'Cambiar rol', onclick: () => { role = role === 'amigo' ? 'compania' : 'amigo'; ctx.setRole?.(role); paintRole(); } }, h('span', { class: 'mc-emo' }), h('small'));
  const wrap = h('div', { class: 'mati-call', id: 'mati-call', role: 'dialog', 'aria-label': 'Llamada con MATI', dataset: { role, engine } },
    h('header', { class: 'mc-top' }, h('b', null, 'MATI'), h('span', { class: 'mc-live' }, '● en vivo'), timer),
    h('div', { class: 'mc-av' }, av.el, lvl),
    status,
    h('div', { class: 'mc-caps' }, you, her, srcs, helpBox),
    h('footer', { class: 'mc-bar' }, roleB, muteB, endB),
    h('p', { class: 'mc-note' }, engine === 'web' ? 'Habla con naturalidad. Si hablas mientras MATI habla, ella se calla y te escucha. Con audífonos funciona mejor.' : 'Habla con naturalidad; cuando haces una pausa, MATI responde. Con audífonos funciona mejor.'));
  function paintRole() { wrap.dataset.role = role; roleB.querySelector('.mc-emo').textContent = role === 'amigo' ? '🤝' : '💗'; roleB.querySelector('small').textContent = role === 'amigo' ? 'Amigo' : 'Compañía'; av.setMood(role === 'amigo' ? 'atenta' : 'tierna'); }
  paintRole();
  document.body.append(wrap);
  const t0call = Date.now(); const tick = setInterval(() => { const s = Math.floor((Date.now() - t0call) / 1000); timer.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }, 1000);
  let wake = null; try { wake = await navigator.wakeLock?.request('screen'); } catch {}
  let speakT0 = 0;
  const setStatus = (st, txt) => { if (st === 'speaking' && state !== 'speaking') speakT0 = performance.now(); state = st; wrap.dataset.state = st; status.textContent = txt; av.setThinking(st === 'thinking'); };

  // ----- Micrófono y nivel (VAD) -----
  let stream = null, actx = null, an = null, buf = null, level = 0, floor = 0.02, echo = 0, raf = 0;
  async function openMic() {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    actx = new (window.AudioContext || window.webkitAudioContext)(); const src = actx.createMediaStreamSource(stream);
    an = actx.createAnalyser(); an.fftSize = 1024; src.connect(an); buf = new Float32Array(an.fftSize);
    const loop = () => { if (closed) return; an.getFloatTimeDomainData(buf); let sum = 0; for (const v of buf) sum += v * v; level = (window.__matiLevel ?? Math.sqrt(sum / buf.length)); onLevel(level); raf = requestAnimationFrame(loop); };
    // rAF se frena en segundo plano; con la pantalla encendida (wake lock) es suficiente
    loop();
  }
  // ----- Detector de voz: ruido de fondo adaptable, voz = nivel claramente por encima -----
  let speechMs = 0, silenceMs = 0, lastT = performance.now(), barge = 0;
  function onLevel(x) {
    const now = performance.now(), dt = Math.min(100, now - lastT); lastT = now;
    lvl.style.setProperty('--l', Math.min(1, x * 8).toFixed(3));
    if (state === 'listening' && !muted) {
      const thr = Math.max(0.012, floor * 2.6);
      if (x > thr) { speechMs += dt; silenceMs = 0; } else { silenceMs += dt; if (speechMs < 250) floor = floor * 0.98 + x * 0.02; }
      if (engine === 'vad') vadTurn(dt);
    } else if (state === 'speaking' && !muted && S.prefs.mati?.barge !== false) {
      // durante la voz de MATI: el eco se aprende y solo una voz claramente más fuerte, sostenida, la interrumpe
      echo = echo * 0.97 + x * 0.03;
      const thr = Math.max(0.05, echo * 2.2, floor * 5);
      barge = x > thr ? barge + dt : Math.max(0, barge - dt * 0.5);
      if (barge > 320) { barge = 0; bargeIn(); }
    }
  }

  // ----- Motor 'web': reconocimiento continuo del navegador -----
  let rec = null, finalTxt = '', interim = '', eouT = 0, recOn = false;
  function startRec() {
    if (engine !== 'web' || recOn || muted || closed) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    rec = new SR(); rec.lang = 'es-CO'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
    rec.onresult = e => {
      if (state !== 'listening') return;
      let fin = '', inter = '';
      for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) fin += r[0].transcript; else inter += r[0].transcript; }
      if (fin) finalTxt = (finalTxt + ' ' + fin).trim();
      interim = inter; you.textContent = (finalTxt + ' ' + interim).trim(); wrap.dataset.you = '1';
      clearTimeout(eouT); eouT = setTimeout(commitWeb, interim ? 1300 : 650); // fin de turno: silencio corto después de hablar
    };
    rec.onerror = e => {
      if (e.error === 'not-allowed') { toast('Para hablar con MATI, permite el micrófono.'); end(); return; }
      // sin servicio de reconocimiento (p. ej. iPhone con DUNA instalada) o micrófono ocupado (algunos Android): se pasa al detector de voz
      if (['service-not-allowed', 'audio-capture', 'network', 'language-not-supported'].includes(e.error) && stream && window.MediaRecorder) { engine = 'vad'; wrap.dataset.engine = 'vad'; stopRec(); if (state === 'listening') startRecorder(); }
    };
    rec.onend = () => { recOn = false; if (state === 'listening' && !muted && !closed) setTimeout(startRec, 150); }; // Chrome corta tras un silencio largo: se reanuda
    try { rec.start(); recOn = true; } catch { recOn = false; }
  }
  function stopRec() { clearTimeout(eouT); if (rec) { rec.onend = null; try { rec.abort(); } catch {} } rec = null; recOn = false; }
  function commitWeb() { const t = (finalTxt + ' ' + interim).trim(); if (!t || state !== 'listening') return; finalTxt = ''; interim = ''; stopRec(); turn({ text: t }); }

  // ----- Motor 'vad': grabar el turno y mandarlo -----
  let mr = null, chunks = [], recT0 = 0;
  function startRecorder() {
    if (engine !== 'vad' || !stream || mr || muted || closed) return;
    const types = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'];
    const mimeType = types.find(t => MediaRecorder.isTypeSupported(t)) || '';
    mr = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 24000 } : undefined); chunks = []; mr.ondataavailable = e => e.data.size && chunks.push(e.data); mr.start(250); recT0 = Date.now(); speechMs = 0; silenceMs = 0;
  }
  async function stopRecorder() { if (!mr) return null; const r = mr; mr = null; if (r.state === 'inactive') return null; const done = new Promise(res => r.onstop = res); r.stop(); await done; return new Blob(chunks, { type: (r.mimeType || 'audio/webm').split(';')[0] }); }
  function vadTurn() {
    if (!mr) return;
    if (speechMs > 0 && !wrap.dataset.you) { wrap.dataset.you = '1'; you.textContent = '🎙️ …'; }
    const long = Date.now() - recT0;
    if (speechMs >= 350 && silenceMs >= 850) { commitVad(); return; }        // habló y hizo una pausa
    if (long > 30000 && speechMs >= 350) { commitVad(); return; }            // turno muy largo
    if (long > 15000 && speechMs < 350) { stopRecorder().then(() => { if (state === 'listening') startRecorder(); }); } // solo silencio: se reinicia
  }
  async function commitVad() {
    const blob = await stopRecorder(); if (!blob || state !== 'listening') return;
    const { blobB64 } = await import('../ia/ia.js');
    turn({ audio: { m: blob.type || 'audio/webm', d: await blobB64(blob) } });
  }

  function listen() {
    if (closed) return;
    you.textContent = ''; delete wrap.dataset.you; speechMs = 0; silenceMs = 0; barge = 0;
    if (muted) { setStatus('muted', 'Micrófono silenciado'); return; }
    setStatus('listening', 'Te escucho…'); av.setSpeaking(false);
    if (engine === 'web') startRec(); else startRecorder();
  }
  function setMute(v) {
    muted = v; muteB.classList.toggle('on', v); muteB.querySelector('svg')?.replaceWith(icon(v ? 'micoff' : 'mic', 26)); muteB.querySelector('small').textContent = v ? 'Activar' : 'Silenciar'; muteB.setAttribute('aria-label', v ? 'Activar micrófono' : 'Silenciar micrófono');
    if (v) { stopRec(); stopRecorder(); if (state === 'listening') setStatus('muted', 'Micrófono silenciado'); }
    else if (state === 'muted' || state === 'idle') listen();
  }

  // ----- Un turno: lo que dijiste → MATI responde en streaming, hablando desde la primera frase -----
  let abort = null, turnId = 0;
  async function turn(input) {
    const my = ++turnId; stopRec(); await stopRecorder();
    cur = { t0: performance.now(), tText: 0, tAudio: 0, tFirstSent: 0, text: input.text || '' }; echo = 0;
    const L = { texto: (input.text || '(audio)').slice(0, 60), motor_escucha: engine }; lat.push(L);
    setStatus('thinking', 'MATI está pensando…'); her.textContent = ''; srcs.innerHTML = ''; helpBox.innerHTML = '';
    if (input.text) you.textContent = input.text;
    const sp = splitter(); let spoken = null, said = '';
    const say = (t, cola) => { if (my !== turnId || !t) return null; said += t; const p = V.decir(t, { dueño: 'mati', cola }); if (!cur.tFirstSent) cur.tFirstSent = performance.now() - cur.t0; return p; };
    abort = new AbortController();
    try {
      const done = await matiStream({ mode: 'chat', role, voz: true, ...input }, {
        signal: abort.signal,
        onHeard: t => { if (my === turnId) { you.textContent = t; cur.text = t; } },
        onDelta: d => {
          if (my !== turnId) return; if (!cur.tText) cur.tText = performance.now() - cur.t0;
          her.textContent += d; const s = sp.push(d); if (s) { spoken = say(s, false); setStatus('speaking', 'MATI habla…'); }
        },
      });
      if (my !== turnId) return;
      if (done.skip) { listen(); return; } // no se entendió nada (ruido): sigue escuchando
      if (done.fixed || her.textContent.trim() !== done.reply.trim()) { her.textContent = done.reply; }
      const rest = done.fixed ? done.reply : (sp.started ? sp.rest() : done.reply);
      if (rest) { V.precargar?.(rest); const p = say(rest, sp.started && !done.fixed); spoken = p || spoken; }
      if (done.mood) av.setMood(done.mood);
      if (done.role && done.role !== role) { role = done.role; ctx.setRole?.(role); paintRole(); }
      if (done.sources?.length) srcs.append(h('small', null, 'Fuentes: '), ...done.sources.map(x => h('a', { href: x.u, target: '_blank', rel: 'noopener' }, x.t)));
      if (done.crisis) helpBox.append(h('div', { class: 'mati-help' }, h('b', null, 'No estás en esto sin compañía'), h('small', null, 'Línea 106 · gratuita y 24 horas. Si estás en peligro, 123.'), h('div', { class: 'row-btns' }, h('a', { class: 'btn primary sm', href: 'tel:106' }, '📞 106'), h('a', { class: 'btn ghost sm', href: 'tel:123' }, '🚨 123'))));
      if (state !== 'speaking') setStatus('speaking', 'MATI habla…');
      ctx.onTurn?.(cur.text, done);
      Object.assign(L, { texto: cur.text.slice(0, 60), primer_texto_ms: Math.round(cur.tText), empieza_a_hablar_ms: Math.round(cur.tFirstSent), respuesta_completa_ms: Math.round(performance.now() - cur.t0), servidor: done.timing, voz: V.motor() });
      // cuando termina TODO lo que dice, vuelve a escuchar (sin eco: pequeña pausa)
      const waitEnd = async () => { for (let i = 0; i < 600 && my === turnId; i++) { await new Promise(r => setTimeout(r, 120)); if (!V.speakingNow() && !V.ahora().cola) { await new Promise(r => setTimeout(r, 250)); if (!V.speakingNow()) break; } } };
      await spoken; await waitEnd();
      if (my === turnId && !closed && state === 'speaking') listen();
    } catch (e) {
      if (my !== turnId || closed) return;
      if (e.name === 'AbortError') return;
      her.textContent = e.message; setStatus('speaking', 'MATI');
      await V.decir(e.message, { dueño: 'mati' }); if (my === turnId && !closed) listen();
    }
  }
  function bargeIn() {
    if (state !== 'speaking') return;
    turnId++; abort?.abort(); V.stop('interrumpe'); av.setSpeaking(false); lat.push({ interrupcion: true, durante: cur ? 'respuesta' : 'saludo', a_los_ms_de_hablar: Math.round(performance.now() - speakT0) });
    listen();
  }
  // primer audio real (para medir la latencia hasta que se oye)
  const offV = V.onState(on => { av.setSpeaking(on && V.ahora().dueño === 'mati'); });

  function end() {
    if (closed) return; closed = true; turnId++; abort?.abort(); stopRec(); stopRecorder(); V.stop('colgar'); offV();
    cancelAnimationFrame(raf); stream?.getTracks().forEach(t => t.stop()); actx?.close().catch(() => {}); clearInterval(tick); wake?.release?.().catch(() => {});
    wrap.classList.add('bye'); setTimeout(() => { wrap.remove(); av.destroy(); }, 260);
    removeEventListener('hashchange', onHash); ctx.onEnd?.();
  }
  const onHash = () => end();
  addEventListener('hashchange', onHash);
  (window.__duna ||= {}).matiCall = { state: () => state, get engine() { return engine; }, lat: () => lat.slice(), end, mute: setMute, av: () => av, level: () => level };

  try { await openMic(); }
  catch (e) { if (engine === 'vad') { toast('Para hablar con MATI, permite el micrófono.'); end(); return; } }
  // saludo corto (sin gastar consulta) y a escuchar
  const hi = role === 'amigo' ? '¡Hola! Aquí estoy. ¿En qué te ayudo?' : 'Hola, aquí estoy contigo. Cuéntame.';
  her.textContent = hi; setStatus('speaking', 'MATI habla…');
  await V.decir(hi, { dueño: 'mati', prioridad: 'normal' });
  if (!closed && state === 'speaking') listen();
}
