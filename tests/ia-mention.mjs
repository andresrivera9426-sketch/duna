// @IA en un chat 1:1 (cifrado) y en un grupo: IA DUNA responde dentro del chat; si algo falla, se ve en el chat (no en silencio).
// node tests/ia-mention.mjs [URL] [directo|grupo] [ok|falla|caido]
// falla: el servidor responde 422 (filtro) · caido: la petición a ia falla por red → debe verse el aviso .ia-fail con Reintentar
import puppeteer, { KnownDevices } from 'puppeteer-core';
const [BASE = 'http://localhost:8088/', which = 'directo', mode = 'ok'] = process.argv.slice(2);
const CHAT = which === 'grupo' ? '037bfbfb-a345-411b-a9a2-5c417bfd0b9c' : '6f82ee8c-b938-40d4-96f8-357b5268be5e';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 200)); });
const net = []; p.on('response', async r => { if (/functions\/v1\/ia$|rest\/v1\/messages\?select|rpc\/send/.test(r.url()) && r.request().method() === 'POST') net.push(r.status() + ' ' + r.url().replace(/^https:\/\/[^/]+/, '').slice(0, 40)); });
await p.evaluateOnNewDocument(() => { window.__toasts = []; const go = () => new MutationObserver(ms => ms.forEach(x => x.addedNodes.forEach(n => { if (n.nodeType === 1 && /toast/.test(n.className)) window.__toasts.push(n.innerText); }))).observe(document.documentElement, { childList: true, subtree: true }); if (document.documentElement) go(); else document.addEventListener('DOMContentLoaded', go); });
if (mode !== 'ok') { await p.setRequestInterception(true); p.on('request', r => { if (/functions\/v1\/ia$/.test(r.url()) && r.method() === 'POST') { if (mode === 'caido') return r.abort('failed'); return r.respond({ status: 422, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: 'IA DUNA no puede ayudar con eso. Prueba con otra pregunta.' }) }); } r.continue(); }); }
await p.goto(BASE); await p.waitForSelector('#f-user', { visible: true });
await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]:not(.ia-row)', { timeout: 90000 }); await sleep(2000);
await p.evaluate(() => { document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()); const S = window.__duna.S; S.prefs.iaOk = S.prefs.iaOk2 = true; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); });
await p.evaluate(id => { location.hash = '#/c/' + id; }, CHAT); await p.waitForSelector('#msg-input'); await sleep(2500);
console.log('E2E:', await p.evaluate(id => { const c = window.__duna.S.chats.get(id); return c?.type + ' ' + !!c?.e2e; }, CHAT));
const n0 = await p.evaluate(() => document.querySelectorAll('#msgs .mrow').length);
await p.evaluate(t => { const ta = document.querySelector('#msg-input'); ta.value = t; ta.dispatchEvent(new Event('input')); }, '@IA arma un plan de tragos con el amigo');
await sleep(300); await p.click('#send-btn'); const t0 = Date.now();
const res = await p.waitForFunction(n => { const rows = [...document.querySelectorAll('#msgs .mrow')]; const last = rows[rows.length - 1]; if (rows.length >= n + 2 && /IA DUNA/.test(last.innerText) && !last.dataset.id?.startsWith('tmp-')) return 'respuesta: ' + last.innerText.slice(0, 160); const err = document.querySelector('.ia-fail'); if (err) return 'aviso: ' + err.innerText; return null; }, { timeout: 60000, polling: 500 }, n0).then(h => h.jsonValue(), () => 'NADA');
console.log('resultado (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s):', res.replace(/\n/g, ' | '));
console.log('red:', net.join(' · ')); console.log('toasts:', await p.evaluate(() => window.__toasts));
if (mode === 'ok') ok(res.startsWith('respuesta'), '@IA en chat ' + which + ' → IA DUNA responde dentro del chat');
else {
  ok(res.startsWith('aviso') && /Reintentar/.test(res), 'Fallo (' + mode + ') visible en el chat con Reintentar');
  const still = await (async () => { await sleep(6000); return p.evaluate(() => !!document.querySelector('.ia-fail')); })();
  ok(still, 'El aviso sigue visible tras 6 s (no es un toast efímero)');
  console.log('registro local:', await p.evaluate(() => localStorage.getItem('duna-ia-mention-log')?.slice(-220)));
}
await p.screenshot({ path: `/workspace/duna-entrega/capturas/v111/ia-mencion-${which}${mode === 'ok' ? '' : '-' + mode}.png` });
ok(!errors.length, 'Sin errores JS ' + errors.join(' | '));
await br.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
