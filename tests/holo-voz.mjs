// Saludo con voz: solo con el interruptor + sonidos activos y fuera del Modo descanso; usa el reproductor único (voz.js → petición 'tts').
import puppeteer, { KnownDevices } from 'puppeteer-core';
const URL_ = process.argv[2] || 'http://localhost:8097/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']); let tts = []; await p.setRequestInterception(true);
p.on('request', r => { if (/functions\/v1\/ia$/.test(r.url()) && r.method() === 'POST') { const b = r.postData() || ''; if (/"tts"|tts/.test(b)) tts.push(b); return r.respond({ status: 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":"stub"}' }); } r.continue(); });
await p.goto(URL_, { waitUntil: 'networkidle2' }); if (await p.$('#f-user')) { await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit'); }
await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 }); await p.waitForFunction(() => window.__duna?.holo, { timeout: 15000 }); await sleep(500);
const run = async (prefs, quiet) => { tts = []; await p.evaluate((pr, q) => { const S = window.__duna.S; S.prefs.ia = { ...S.prefs.ia, ...pr }; S.prefs.sound = pr.sound; S.prefs.quiet = q; window.__duna.holo.show(new Date(), { preview: true }); }, prefs, quiet); await sleep(1500); await p.evaluate(() => window.__duna.holo.dismiss(true)); return tts.length; };
ok(await run({ holoVoz: false, sound: true }, { on: false }) === 0, 'Voz apagada (predeterminado): 0 peticiones de voz');
const nV = await run({ holoVoz: true, sound: true }, { on: false }); console.log('registro', JSON.stringify(await p.evaluate(() => window.__duna.voz?.registro?.())), await p.evaluate(() => JSON.stringify(window.__duna.voz?.ahora?.()))); ok(nV === 1, 'Voz activada: usa el controlador único de voz (1 petición tts) · ' + nV);
ok(await run({ holoVoz: true, sound: false }, { on: false }) === 0, 'Sonidos de DUNA apagados: no habla');
ok(await run({ holoVoz: true, sound: true }, { on: true, a: 0, b: 1439 }) === 0, 'Modo descanso activo: no habla');
await p.evaluate(() => { const S = window.__duna.S; S.prefs.ia.holoVoz = false; S.prefs.sound = true; S.prefs.quiet = { on: false }; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); });
await br.close(); console.log(fails ? `\n${fails} FALLAS` : '\nTODO OK'); process.exit(fails ? 1 : 0);
