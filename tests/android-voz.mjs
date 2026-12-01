// Voz del teléfono (TextToSpeech nativo, APK 1.0.10) para IA DUNA en el emulador: una sola voz, voz fija mujer/hombre.
import { attach, sleep, shot } from './android-cdp.mjs';
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const c = await attach(); await sleep(3000);
await c.ev(`document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()); 1`);
const info = await c.ev(`window.Capacitor.Plugins.DunaNative.info().then(i => JSON.stringify({ v: i.version, tts: i.tts }))`); console.log('nativo:', info);
const vs = JSON.parse(await c.ev(`window.Capacitor.Plugins.DunaNative.ttsVoices().then(r => JSON.stringify(r))`));
console.log('voces es:', vs.voices.length, 'total', vs.total, vs.engine, vs.voices.slice(0, 12).map(v => v.name + (v.local ? '' : '(red)')).join(', '));
ok(vs.ok && vs.voices.length > 0, 'TextToSpeech del teléfono disponible con voces en español');
// eventos tts
await c.ev(`window.__tts = []; window.Capacitor.Plugins.DunaNative.addListener('tts', e => window.__tts.push(e.state + ':' + e.id)); 1`);
await c.ev(`(() => { const S = window.__duna.S; S.prefs.iaOk = S.prefs.iaOk2 = true; S.prefs.ia = { ...(S.prefs.ia || {}), vozNeural: false, voz: 'mujer' }; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); return 1; })()`);
await c.ev(`document.querySelector('[aria-label="Ajustes"]')?.click() || window.__duna?.openSettings?.(); 1`); await sleep(1200);
await c.ev(`[...document.querySelectorAll('.info-row')].find(b => /IA DUNA/.test(b.textContent))?.click(); 1`); await sleep(1500);
ok(await c.ev(`!!document.querySelector('#voz-mujer')`), 'Ajustes › IA DUNA abre en la app');
shot('/workspace/duna-entrega/capturas/v111/ia-voz-ajustes-android.png');
await c.ev(`document.querySelector('#probar-mujer').click(); 1`); await sleep(300);
await c.ev(`document.querySelector('#probar-hombre').click(); 1`); await sleep(300);
await c.ev(`document.querySelector('#probar-mujer').click(); 1`); await sleep(6000);
const ev = JSON.parse(await c.ev(`JSON.stringify(window.__tts)`)); console.log('eventos:', ev.join(' '));
// nunca dos "start" seguidos sin "stop/done" en medio
let live = 0, max = 0; for (const e of ev) { if (e.startsWith('start')) live++; if (/^(stop|done|error)/.test(e)) live = Math.max(0, live - 1); max = Math.max(max, live); }
ok(ev.some(e => e.startsWith('start')) && max <= 1, 'Toques rápidos: una sola voz a la vez (máx. ' + max + ')');
ok(ev.some(e => e.startsWith('done')), 'La lectura termina normalmente');
const prefs = JSON.parse(await c.ev(`JSON.stringify(window.__duna.S.prefs.ia)`)); console.log('voces fijadas:', prefs.natVoice_mujer, '/', prefs.natVoice_hombre);
ok(prefs.natVoice_mujer && prefs.natVoice_hombre && prefs.natVoice_mujer !== prefs.natVoice_hombre, 'Voz fija distinta para mujer y hombre');
await c.ev(`window.__tts = []; document.querySelector('#probar-hombre').click(); 1`); await sleep(1200);
await c.ev(`dispatchEvent(new Event('duna:rec')); 1`); await sleep(500);
const ev2 = JSON.parse(await c.ev(`JSON.stringify(window.__tts)`)); console.log('grabar:', ev2.join(' '));
ok(ev2.some(e => e.startsWith('stop')), 'Grabar detiene la voz del teléfono');
await c.ev(`(() => { const S = window.__duna.S; S.prefs.ia.vozNeural = true; S.prefs.ia.voz = 'mujer'; localStorage.setItem('duna-prefs', JSON.stringify(S.prefs)); document.querySelectorAll('.sheet-wrap').forEach(s => s.remove()); return 1; })()`);
c.close(); console.log(fails ? fails + ' FALLO(S)' : 'TODO OK'); process.exit(fails ? 1 : 0);
