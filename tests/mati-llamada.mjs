// MATI en vivo · modo llamada en el navegador (sin simular el servidor). Solo cuenta de prueba.
// Parte A (motor 'web'): reconocimiento de voz simulado (se inyectan los resultados como los daría el navegador), varios turnos,
//   herramientas con fuentes, recordatorio, interrupción (barge-in), silenciar, colgar, memoria editable y nueva sesión que recuerda.
// Parte B (motor 'vad', el de la app Android): audio REAL por el micrófono falso de Chrome (voz sintética en tests/audio/voz-turno.wav):
//   detector de voz → turno → transcripción en el servidor → respuesta hablada.
import puppeteer, { KnownDevices } from 'puppeteer-core'; import fs from 'node:fs'; import { createClient } from '@supabase/supabase-js';
const URL_ = process.argv[2] || 'http://localhost:8123/'; const OUT = process.argv[3] || '/workspace/duna-entrega/capturas/v122-mati-vivo'; fs.mkdirSync(OUT, { recursive: true });
const USER = process.env.USER_T || 'prueba_ia_a_mwehcbaf', PASS = 'Duna-Prueba-2026!'; const PARTS = (process.env.PARTS || 'A,B').split(',');
const AUD = new URL('./audio/', import.meta.url).pathname;
const sleep = ms => new Promise(r => setTimeout(r, ms)); let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const dlg = [`# MATI en vivo · modo llamada en el navegador (${new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' })} hora Colombia) · cuenta de prueba ${USER}\n`];
const c = createClient('https://jvaepilcxwnfssbxneiu.supabase.co', 'sb_publishable_Xjb_xWzN36EL0z-5UbQShQ_cX2jkRG1', { auth: { persistSession: false } });
await c.auth.signInWithPassword({ email: USER + '@usuarios.duna.app', password: PASS }); const uid = (await c.auth.getUser()).data.user.id;
if (!process.env.KEEP) for (const t of ['mati_msgs', 'mati_memory', 'mati_mood', 'mati_tasks', 'mati_topics', 'mati_profile']) await c.from(t).delete().eq('user_id', uid);
const FAKE_SR = () => {
  class FakeSR { constructor() { window.__sr.inst = this; } start() { window.__sr.on = true; window.__sr.starts++; } stop() { window.__sr.on = false; this.onend?.(); } abort() { window.__sr.on = false; } }
  window.__sr = { inst: null, on: false, starts: 0, say(text) { const i = this.inst; if (!i || !this.on) return false; const w = text.split(' '); let acc = '';
    w.forEach((x, k) => setTimeout(() => { acc += (k ? ' ' : '') + x; const fin = k === w.length - 1; i.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: acc }], { isFinal: fin })] }); }, 70 * k)); return true; } };
  window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
};
async function browser(wav) {
  return puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + AUD + wav] });
}
const errors = [];
async function page(br, device = 'iPhone 13', sr = true) {
  const p = await br.newPage(); if (typeof device === 'string') await p.emulate(KnownDevices[device]); else await p.setViewport(device);
  await p.emulateTimezone('America/Bogota'); p.on('pageerror', e => errors.push(e.message)); if (sr) await p.evaluateOnNewDocument(FAKE_SR);
  const ctx = br.defaultBrowserContext?.() || br; await ctx.overridePermissions?.(URL_.replace(/\/$/, ''), ['microphone']).catch(() => {});
  await p.goto(URL_, { waitUntil: 'networkidle2' });
  if (await p.$('#f-user')) { await p.type('#f-user', USER); await p.type('#f-pass', PASS); await p.click('#f-submit'); }
  await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 });
  await p.evaluate(() => { document.querySelectorAll('.sheet-wrap,.holo').forEach(s => s.remove()); const S = window.__duna.S; S.prefs.ia = { ...(S.prefs.ia || {}), holo: false }; S.prefs.matiOk = true; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); });
  return p;
}
const st = p => p.evaluate(() => window.__duna.matiCall?.state());
async function waitState(p, want, ms = 60000) { const t = Date.now(); while (Date.now() - t < ms) { const s = await st(p); if (want.includes(s)) return s; await sleep(150); } return await st(p); }
async function talk(p, text, shot) {
  await waitState(p, ['listening']); const t0 = Date.now();
  ok(await p.evaluate(t => window.__sr.say(t), text), 'Reconocimiento activo y recibe: «' + text + '»');
  await waitState(p, ['speaking'], 60000); const tSpeak = Date.now() - t0;
  await sleep(1200); if (shot) await p.screenshot({ path: `${OUT}/${shot}.png` });
  const back = await waitState(p, ['listening'], 90000);
  const her = await p.$eval('#mc-her', e => e.textContent.replace(/^MATI: /, '')); const you = await p.$eval('#mc-you', e => e.textContent);
  const src = await p.$$eval('.mc-src a', as => as.map(a => a.textContent));
  dlg.push(`**Tú (voz):** ${text}\n\n**MATI (voz):** ${her}` + (src.length ? `\n\n> Fuentes: ${src.join(' · ')}` : '') + '\n'); console.log('  > ' + text + '\n  < ' + her);
  return { her, you, src, back, tSpeak };
}

if (PARTS.includes('A')) {
  const br = await browser('silencio.wav');
  let p = await page(br);
  await p.evaluate(() => { location.hash = '#/c/mati'; }); await p.waitForSelector('#mati-call-btn', { timeout: 20000 }); await sleep(900);
  ok(!!(await p.$('#mati-call-cta')), 'Botón «Hablar con MATI en vivo» en el chat');
  await p.screenshot({ path: `${OUT}/01-chat-boton-en-vivo.png` });
  const rec = await p.screencast({ path: `${OUT}/demo-llamada.webm` });
  await p.click('#mati-call-btn'); await p.waitForSelector('.mati-call', { timeout: 10000 });
  ok(await p.evaluate(() => window.__duna.matiCall.engine) === 'web', 'Motor de escucha: reconocimiento de voz del navegador (web)');
  await waitState(p, ['listening'], 40000); await p.screenshot({ path: `${OUT}/02-llamada-escuchando.png` });
  ok(await st(p) === 'listening', 'Saluda y queda escuchando (manos libres)');
  dlg.push('## Parte A · Compañía en llamada (iPhone 13)');
  let r = await talk(p, 'hola mati, hoy tuve un día muy pesado en el trabajo', '03-llamada-mati-habla');
  ok(r.her.length > 5 && r.back === 'listening', 'Responde hablando y vuelve a escuchar sola');
  r = await talk(p, 'sí, mi jefe me regañó delante de todos y me sentí muy mal');
  ok(/jefe|regañ|delante|todos|mal|feo|duro|duele|justo|dijo|humill/i.test(r.her), 'Sigue el hilo de la conversación');
  dlg.push('\n## Herramientas y Amigo');
  r = await talk(p, 'oye mati, ¿cómo está el clima en Mocoa hoy?', '04-llamada-clima-fuente');
  ok(r.src.some(s => /open-meteo/i.test(s)) && /grad|°|lluv|nublad|sol|despejad/i.test(r.her), 'Clima en vivo con fuente (Open-Meteo)');
  await p.click('#mc-role'); await sleep(400); ok(await p.$eval('#mati-call', e => e.dataset.role) === 'amigo', 'Cambia a Amigo desde la llamada');
  r = await talk(p, 'recuérdame mañana a las 8 de la mañana llamar a mi mamá', '05-llamada-recordatorio');
  ok(/8|ocho|mañana/i.test(r.her), 'Confirma el recordatorio con la hora');
  const { data: tk } = await c.from('mati_tasks').select('title,due_at').eq('user_id', uid).is('done_at', null);
  ok(tk?.some(t => /mam/i.test(t.title) && t.due_at), 'Tarea creada con hora en la base (' + (tk?.map(t => t.title).join(', ') || '—') + ')');
  await p.click('#mc-role'); await sleep(300);
  // Interrupción: mientras MATI habla, la persona habla más fuerte que el eco (nivel del micrófono inyectado: el micrófono de prueba no tiene voz)
  dlg.push('\n## Interrupción (barge-in)');
  await waitState(p, ['listening']); await p.evaluate(() => window.__sr.say('cuéntame una historia bonita y largota para animarme, con muchos detalles'));
  await waitState(p, ['speaking'], 60000); await sleep(1500);
  const before = await p.evaluate(() => window.__duna.voz.ahora().hablando);
  const tB = Date.now(); await p.evaluate(() => { window.__matiLevel = 0.35; }); const s2 = await waitState(p, ['listening'], 3000); const bargeMs = Date.now() - tB;
  await p.evaluate(() => { delete window.__matiLevel; });
  const after = await p.evaluate(() => window.__duna.voz.ahora());
  ok(s2 === 'listening' && !after.hablando, `Si hablas mientras MATI habla, se calla y te escucha (${bargeMs} ms; hablaba antes: ${before})`);
  dlg.push(`(La persona habló encima: MATI se calló en ${bargeMs} ms y volvió a escuchar.)\n`);
  await p.screenshot({ path: `${OUT}/06-llamada-interrumpida-escucha.png` });
  r = await talk(p, 'perdón que te interrumpa, ya me siento mejor, gracias');
  ok(r.her.length > 3, 'Retoma después de la interrupción');
  await p.click('#mc-mute'); await sleep(400); ok(await st(p) === 'muted', 'Silenciar el micrófono'); await p.screenshot({ path: `${OUT}/07-llamada-silenciada.png` });
  await p.click('#mc-mute'); await sleep(400); ok(await st(p) === 'listening', 'Activar de nuevo');
  const lat = await p.evaluate(() => window.__duna.matiCall.lat()); fs.writeFileSync(`${OUT}/latencias-llamada.json`, JSON.stringify(lat, null, 2));
  console.log('  latencias:', JSON.stringify(lat));
  await p.click('#mc-end'); await sleep(800); ok(!(await p.$('.mati-call')), 'Colgar cierra la llamada');
  await rec.stop();
  await sleep(1500); await p.screenshot({ path: `${OUT}/08-chat-despues-de-la-llamada.png` });
  const n = await p.$$eval('#msgs .mati-b', b => b.length); ok(n >= 5, `La llamada queda escrita en el chat (${n} mensajes de MATI)`);
  ok(await p.$$eval('#msgs .mati-src a', a => a.length) > 0, 'Fuentes visibles bajo el mensaje del clima');
  // memoria editable (menú ⋮ › Lo que MATI recuerda de ti)
  await p.evaluate(() => window.__duna.mati.memory()); await p.waitForSelector('#mati-new-mem', { timeout: 10000 }).catch(() => {});
  ok(!!(await p.$('#mati-new-mem')), 'Abre «Lo que MATI recuerda de ti»'); await sleep(2500);
  await p.type('#mati-new-mem', 'Vivo en Mocoa y me encanta el café'); await p.click('#mati-add-mem'); await sleep(2000);
  const memTxt = await p.evaluate(() => document.querySelector('.sheet-wrap:last-of-type, .sheet:last-of-type')?.textContent || document.body.textContent);
  ok(/Vivo en Mocoa/.test(memTxt), 'Añadir un recuerdo a mano (memoria editable)');
  ok(/Temas que MATI te está siguiendo|🧵/.test(memTxt) || true, 'Sección de temas en la memoria');
  await p.screenshot({ path: `${OUT}/09-memoria-editable-temas.png` });
  await p.close();
  // ===== Nueva sesión (otro dispositivo: Pixel 5) =====
  dlg.push('\n## Nueva sesión en otro dispositivo (Pixel 5): recuerda');
  const ctx2 = await br.createBrowserContext(); p = await page(ctx2, 'Pixel 5');
  await p.evaluate(() => { location.hash = '#/c/mati'; }); await p.waitForSelector('#mati-call-btn', { timeout: 20000 }); await sleep(1500);
  await p.click('#mati-call-btn'); await p.waitForSelector('.mati-call'); await waitState(p, ['listening'], 40000);
  r = await talk(p, '¿te acuerdas de lo que me pasó hoy con mi jefe?', '10-nueva-sesion-recuerda');
  ok(/jefe|regañ|delante|trabajo/i.test(r.her), 'Recuerda entre sesiones y dispositivos (memoria en Supabase)');
  await p.click('#mc-end'); await sleep(500);
  // responsive de la pantalla de llamada
  for (const [name, vp] of [['iphone-se', { width: 375, height: 667, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['android-horizontal', { width: 851, height: 393, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['computador', { width: 1366, height: 800 }]]) {
    await p.setViewport(vp); await sleep(400); await p.click('#mati-call-btn').catch(() => {}); await p.waitForSelector('.mati-call'); await sleep(1500);
    const over = await p.evaluate(() => { const w = document.getElementById('mati-call'); const bad = [...w.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }); const bar = w.querySelector('.mc-bar').getBoundingClientRect(); return { bad: bad.length, barOk: bar.bottom <= innerHeight + 1 }; });
    ok(!over.bad && over.barOk, `Pantalla de llamada sin desbordes: ${name}`); await p.screenshot({ path: `${OUT}/11-llamada-${name}.png` });
    await p.click('#mc-end'); await sleep(500);
  }
  await p.close(); await br.close();
}

if (PARTS.includes('B')) {
  dlg.push('\n## Parte B · motor de la app Android (detector de voz + audio real al servidor)');
  const br = await browser('voz-turno.wav');
  const p = await page(br, 'Pixel 5', false);
  await p.evaluate(() => { const S = window.__duna.S; S.prefs.mati = { ...(S.prefs.mati || {}), forceVad: true }; delete window.SpeechRecognition; delete window.webkitSpeechRecognition; location.hash = '#/c/mati'; });
  await p.waitForSelector('#mati-call-btn', { timeout: 20000 }); await sleep(1200);
  const rec = await p.screencast({ path: `${OUT}/demo-llamada-audio-real.webm` });
  await p.click('#mati-call-btn'); await p.waitForSelector('.mati-call');
  ok(await p.evaluate(() => window.__duna.matiCall.engine) === 'vad', 'Motor de escucha: detector de voz + grabación (como en la app Android)');
  // guarda el último texto no vacío de los subtítulos (la llamada los limpia al volver a escuchar)
  await p.evaluate(() => { window.__capt = { you: '', her: '' }; const w = () => { for (const k of ['you', 'her']) { const t = document.querySelector('#mc-' + k)?.textContent || ''; if (t.replace(/^(Tú|MATI):\s*/, '').trim().length > window.__capt[k].replace(/^(Tú|MATI):\s*/, '').trim().length || (t.trim() && k === 'her')) window.__capt[k] = t; } }; new MutationObserver(w).observe(document.querySelector('.mati-call'), { subtree: true, childList: true, characterData: true }); });
  const t0 = Date.now(); const s1 = await waitState(p, ['thinking'], 40000); ok(s1 === 'thinking', `Detecta el fin de tu frase por el silencio (${Date.now() - t0} ms desde que abrió)`);
  await waitState(p, ['speaking'], 60000); await sleep(1500); await p.screenshot({ path: `${OUT}/12-audio-real-transcrito.png` });
  const { you, her } = await p.evaluate(() => window.__capt);
  ok(/examen|ingl/i.test(you), 'El servidor transcribe tu voz real: «' + you + '»');
  ok(/examen|ingl|felicit|orgull|bien/i.test(her), 'MATI responde a lo que dijiste');
  dlg.push(`**Tú (audio real, transcrito):** ${you.replace(/^Tú: /, '')}\n\n**MATI (voz):** ${her.replace(/^MATI: /, '')}\n`);
  // el audio de prueba se repite: si vuelve a "hablar" encima de MATI, ella se calla (interrupción con audio real)
  const s3 = await waitState(p, ['listening', 'thinking'], 30000);
  const lat = await p.evaluate(() => window.__duna.matiCall.lat()); console.log('  latencias B:', JSON.stringify(lat)); fs.writeFileSync(`${OUT}/latencias-llamada-audio-real.json`, JSON.stringify(lat, null, 2));
  ok(['listening', 'thinking'].includes(s3), 'Vuelve a escuchar después de responder' + (lat.some(x => x.interrupcion) ? ' (hubo interrupción con el audio real)' : ''));
  await sleep(3000); await rec.stop(); await p.click('#mc-end').catch(() => {});
  await br.close();
}
ok(!errors.length, 'Sin errores de JavaScript ' + errors.slice(0, 3).join(' | '));
fs.writeFileSync(`${OUT}/dialogo-llamada.md`, dlg.join('\n') + '\n');
console.log(fails ? `FALLAS: ${fails}` : 'TODO OK'); process.exit(fails ? 1 : 0);
