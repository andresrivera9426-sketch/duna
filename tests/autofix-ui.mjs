// Autocorrección automática en la app: enviar corregido, marca «corregido», ver/restaurar original, interruptor, caída de la IA y chat cifrado.
// node tests/autofix-ui.mjs [URL]
import puppeteer, { KnownDevices } from 'puppeteer-core';
const URL = process.argv[2] || 'http://localhost:8088/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']); const errors = []; p.on('pageerror', e => errors.push(e.message));
let fixCalls = 0, delayFix = 0; await p.setRequestInterception(true);
p.on('request', async r => { if (/functions\/v1\/ia$/.test(r.url()) && r.method() === 'POST' && /"mode":"fix"/.test(r.postData() || '')) { fixCalls++; if (delayFix) { await sleep(delayFix); return r.abort('timedout').catch(() => {}); } } r.continue().catch(() => {}); });
await p.goto(URL, { waitUntil: 'networkidle2' }); await p.waitForSelector('#f-user'); await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 }); await sleep(2500); await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(x => x.remove()));
const chats = await p.evaluate(() => [...window.__duna.S.chats.values()].map(c => ({ id: c.id, t: c.type, e2e: !!c.e2e })));
console.log('chats de prueba:', JSON.stringify(chats));
const plain = chats.find(c => c.t === 'direct'); const group = chats.find(c => c.t === 'group'); // los 1:1 van cifrados de extremo a extremo
await p.evaluate(() => { const S = window.__duna.S; S.prefs.iaOk = S.prefs.iaOk2 = true; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); });
if (!plain) { console.log('No hay chat sin cifrar para la prueba'); process.exit(2); }
const open = async id => { await p.evaluate(i => { location.hash = '#/c/' + i; }, id); await p.waitForSelector('#msg-input'); await sleep(2000); };
const send = async (t, wait = 1800) => { await p.evaluate(t => { const ta = document.querySelector('#msg-input'); ta.value = t; ta.dispatchEvent(new Event('input')); }, t); await sleep(wait);
  const n = await p.evaluate(() => window.__duna.S.msgs.get(window.__duna.S.current).length); const t0 = Date.now(); await p.click('#send-btn');
  await p.waitForFunction(n => { const a = window.__duna.S.msgs.get(window.__duna.S.current); const l = a[a.length - 1]; return a.length > n && !l._pending && !String(l.id).startsWith('tmp-'); }, { timeout: 25000, polling: 100 }, n).catch(() => {});
  const ms = Date.now() - t0; await sleep(600); const m = await p.evaluate(() => { const a = window.__duna.S.msgs.get(window.__duna.S.current); const l = a[a.length - 1]; return { id: l.id, body: l.body, pending: l._pending }; }); return { ...m, ms }; };
await open(plain.id);
const CASES = [['hola q tal como estas parce', /^Hola,? ¿Qué tal\?,? ¿Cómo estás,? parce\?$|^Hola,? ¿qué tal\?,? ¿cómo estás,? parce\?$/i], ['no se si mañana podre ir, tengo q trabajar jaja 😅', /^No sé si mañana podré ir, tengo que trabajar,? jaja 😅$/], ['@IA mira https://duna.app/x tambien', null]];
const first = CASES[0];
let r = await send(first[0]); console.log(`  «${first[0]}» → «${r.body}» (${r.ms} ms)`);
ok(r.body !== first[0] && first[1].test(r.body), 'Se envía corregido sin preguntar');
ok(await p.evaluate(() => !!document.querySelector('#msgs .fix-chip')), 'Aparece la marca «✨ corregido»');
await p.click('#msgs .mrow:last-child .fix-chip'); await sleep(400);
const blk = await p.evaluate(() => document.querySelector('#msgs .fix-block .txt')?.innerText); ok(blk === first[0], 'Tocar la marca muestra el original: «' + blk + '»');
await p.screenshot({ path: '/workspace/duna-entrega/capturas/v115/autocorreccion-original.png' });
await p.click('#msgs .fix-undo'); await sleep(1500);
const after = await p.evaluate(() => { const a = window.__duna.S.msgs.get(window.__duna.S.current); const l = a[a.length - 1]; return { body: l.body, chip: !!document.querySelector('#msgs .fix-chip'), ed: !!l.edited_at }; });
ok(after.body === first[0] && !after.chip, 'Restaurar original funciona sin confirmaciones: «' + after.body + '»');
r = await send(CASES[1][0]); console.log(`  «${CASES[1][0]}» → «${r.body}» (${r.ms} ms)`); ok(CASES[1][1].test(r.body), 'Conserva emoji y jerga');
await p.screenshot({ path: '/workspace/duna-entrega/capturas/v115/autocorreccion-chat.png' });
r = await send('@IA mira https://duna.app/x tambien'); console.log(`  → «${r.body}»`); ok(/@IA mira https:\/\/duna\.app\/x también/.test(r.body), 'Conserva @mención y enlace');
r = await send('😂😂😂', 300); ok(r.body === '😂😂😂', 'Solo emojis: no se toca');
const calls0 = fixCalls; r = await send('ok', 300); ok(r.body === 'ok' && fixCalls === calls0, 'Texto muy corto: no consulta la IA');
// Interruptor apagado
await p.evaluate(() => { const S = window.__duna.S; S.prefs.ia = { ...(S.prefs.ia || {}), autofix: false }; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); });
const c1 = fixCalls; r = await send('tambien voy a ir manana', 1500); ok(r.body === 'tambien voy a ir manana' && fixCalls === c1, 'Interruptor apagado: se envía tal cual');
await p.evaluate(() => { const S = window.__duna.S; S.prefs.ia.autofix = true; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); });
// La IA no responde: se envía igual (con la corrección local) y no se bloquea
delayFix = 15000; r = await send('tambien voy a ir despues al medico', 100); delayFix = 0;
console.log(`  IA caída: «${r.body}» (${r.ms} ms)`); ok(r.ms < 6500 && /^también voy a ir después al médico$/i.test(r.body), 'IA lenta/caída: sale en ≤ 4 s con la corrección local, nunca se bloquea');
// Sin haber aceptado IA DUNA, en el chat cifrado solo se corrige en el teléfono (nada sale hacia la IA)
await p.evaluate(() => { const S = window.__duna.S; S.prefs.iaOk = S.prefs.iaOk2 = false; });
const c2 = fixCalls; r = await send('tambien voy a ir manana al medico', 1500); console.log(`  1:1 sin aceptar IA: «${r.body}»`);
ok(fixCalls === c2 && r.body === 'también voy a ir manana al médico', 'Chat cifrado sin aceptar IA DUNA: no sale nada a la IA; solo tildes locales');
// Grupo (no cifrado)
if (group) { await p.evaluate(() => { const S = window.__duna.S; S.prefs.iaOk2 = true; }); await open(group.id); r = await send('buenas a todos q bueno verlos por aqui', 1800); console.log(`  grupo: «${r.body}»`); ok(r.body !== 'buenas a todos q bueno verlos por aqui' && /qu[eé]/.test(r.body), 'Grupo: se corrige'); await p.screenshot({ path: '/workspace/duna-entrega/capturas/v115/autocorreccion-grupo.png' }); }
ok(!errors.length, 'Sin errores JS ' + errors.join(' | '));
await br.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
