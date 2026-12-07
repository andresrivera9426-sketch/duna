// MATI usa el controlador único de voz (voz-control.js): dueño 'mati', una sola voz a la vez, se calla al salir. Solo cuenta de prueba.
import puppeteer, { KnownDevices } from 'puppeteer-core';
const URL_ = process.argv[2] || 'http://localhost:8121/', USER = process.env.USER_T || 'prueba_ia_a_mwehcbaf', PASS = 'Duna-Prueba-2026!';
const sleep = ms => new Promise(r => setTimeout(r, ms)); let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const p = await br.newPage(); await p.emulate(KnownDevices['iPhone 13']); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(URL_, { waitUntil: 'networkidle2' });
if (await p.$('#f-user')) { await p.type('#f-user', USER); await p.type('#f-pass', PASS); await p.click('#f-submit'); }
await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 });
await p.evaluate(() => { document.querySelectorAll('.sheet-wrap,.holo').forEach(s => s.remove()); location.hash = '#/c/mati'; });
await sleep(2500); if (await p.$('#mati-start')) { await p.click('#mati-start'); }
await p.waitForSelector('#msgs .mati-b .ia-act[aria-label="Escuchar"]', { timeout: 30000 }); await sleep(800);
const btns = await p.$$('#msgs .mati-b .ia-act[aria-label="Escuchar"]');
await btns[btns.length - 1].click(); await sleep(2500);
const a1 = await p.evaluate(() => window.__duna.voz.ahora()); console.log('  ahora 1:', JSON.stringify({ ...a1, texto: a1.texto?.slice(0, 60) }));
ok(a1.dueño === 'mati', 'La voz de MATI pasa por voz-control con dueño "mati"');
await btns[btns.length - 2].click(); await sleep(2500);
const a2 = await p.evaluate(() => window.__duna.voz.ahora()); console.log('  ahora 2:', JSON.stringify({ ...a2, texto: a2.texto?.slice(0, 60) }));
ok(a2.cola === 0 && a2.texto !== a1.texto, 'Otra respuesta corta la anterior (una sola voz, sin cola)');
const nAudio = await p.evaluate(() => document.querySelectorAll('audio').length); ok(nAudio <= 1, 'Un solo reproductor de audio en la página (' + nAudio + ')');
await p.evaluate(() => { location.hash = '#/'; }); await sleep(1200);
const a3 = await p.evaluate(() => window.__duna.voz.ahora()); ok(!a3.hablando, 'Al salir de MATI se calla');
const reg = await p.evaluate(() => window.__duna.voz.registro().slice(-8)); console.log('  registro:', JSON.stringify(reg).slice(0, 900));
ok(!errs.length, 'Sin errores de JavaScript ' + errs.join(' | '));
await br.close(); console.log(fails ? `FALLAS: ${fails}` : 'TODO OK'); process.exit(fails ? 1 : 0);
