// Hilo de la conversación en el servidor (ia v30): resumen + memoria, recap en paralelo, respuestas cortas con contexto, voz en línea, fix intacto.
import { createClient } from '@supabase/supabase-js';
const SB_URL = 'https://jvaepilcxwnfssbxneiu.supabase.co', SB_KEY = 'sb_publishable_Xjb_xWzN36EL0z-5UbQShQ_cX2jkRG1';
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const sb = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });
const r0 = await sb.auth.signInWithPassword({ email: 'prueba_ia_a_mwehcbaf@usuarios.duna.app', password: 'Duna-Prueba-2026!' }); if (r0.error) throw r0.error;
const call = async body => { const t = Date.now(); const { data, error } = await sb.functions.invoke('ia', { body }); let e = null; if (error) { try { e = await error.context.json(); } catch { e = error.message; } } return { data, e, ms: Date.now() - t }; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
// 1) Memoria: un dato contado "antes" (solo en memory, no en el historial) se usa
let x = await call({ mode: 'chat', me: 'Ana', text: '¿Te acuerdas cómo se llama mi perro?', history: [], memory: ['Tiene un perro llamado Coco', 'Vive en Mocoa'] });
ok(/Coco/i.test(x.data?.text || ''), `Memoria corta: recuerda el perro (${x.ms} ms) · ${(x.data?.text || JSON.stringify(x.e)).slice(0, 140)}`);
await sleep(1500);
// 2) Resumen rodante: lo antiguo solo está en summary
x = await call({ mode: 'chat', me: 'Ana', text: '¿y a qué hora quedamos?', history: [{ r: 'me', t: 'Gracias por la ayuda' }, { r: 'ia', t: 'Con gusto.' }], summary: 'Ana planea una reunión familiar el sábado a las 4 de la tarde en la casa de su mamá; ya pidió la torta.' });
ok(/4|cuatro/i.test(x.data?.text || ''), `Resumen rodante: responde con lo resumido (${x.ms} ms) · ${(x.data?.text || JSON.stringify(x.e)).slice(0, 140)}`);
await sleep(1500);
// 3) Respuesta corta interpretada con contexto y sin volver a saludar
const h3 = [{ r: 'me', t: 'Hola, quiero ideas de regalo para mi hermano de 15 años que le gusta el fútbol' }, { r: 'ia', t: '¡Hola! Te propongo: 1) una camiseta de su equipo, 2) un balón profesional, 3) unos guayos.' }];
x = await call({ mode: 'chat', me: 'Ana', text: 'el segundo, cuánto cuesta más o menos?', history: h3 });
const t3 = x.data?.text || '';
ok(/bal[oó]n/i.test(t3) && !/^\s*¡?hola/i.test(t3), `"el segundo" = balón y sin saludar otra vez (${x.ms} ms) · ${t3.slice(0, 160)}`);
await sleep(1500);
// 4) recap: devuelve resumen + memoria nueva en paralelo
x = await call({ mode: 'chat', me: 'Ana', text: 'Listo, gracias', history: [{ r: 'me', t: 'me gusta que me digas Anita' }, { r: 'ia', t: '¡Claro, Anita!' }], learn: [{ r: 'me', t: 'me gusta que me digas Anita' }, { r: 'me', t: 'trabajo como profesora en Puerto Asís' }], recap: [{ r: 'me', t: 'Quiero organizar el cumpleaños de mi mamá el 20 de diciembre' }, { r: 'ia', t: 'Buena idea, ¿cuántos invitados?' }] });
const rc = x.data?.recap;
ok(rc && /diciembre|cumplea/i.test(rc.summary) && rc.memory?.some(m => /Anita/i.test(m)) && rc.memory?.some(m => /profesora/i.test(m)), `Recap en paralelo (${x.ms} ms): ${JSON.stringify(rc).slice(0, 260)}`);
await sleep(1500);
// 5) voz en línea
x = await call({ mode: 'chat', me: 'Ana', text: 'Dime una frase corta de ánimo', history: [], voz: true, tts: 'mujer' });
ok(x.data?.text && x.data?.audio?.d?.length > 1000, `Modo voz: texto + audio en la misma respuesta (${x.ms} ms, audio ${x.data?.audio ? Math.round(x.data.audio.d.length / 1024) + ' KB ' + x.data.audio.m : 'no'})`);
await sleep(1500);
// 6) autocorrección intacta
x = await call({ mode: 'fix', me: 'Ana', text: 'hola q tal como estas' });
ok(/¿/.test(x.data?.text || '') || x.data?.text, `fix sigue funcionando (${x.ms} ms): ${x.data?.text || JSON.stringify(x.e)}`);
console.log(fails ? `\n${fails} FALLAS` : '\nTODO OK'); process.exit(fails ? 1 : 0);
