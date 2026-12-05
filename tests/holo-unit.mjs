// Saludo holograma: lógica de franjas, límite de 3 al día, persistencia por día y texto. node tests/holo-unit.mjs
import { build } from 'esbuild';
await build({ entryPoints: ['src/features/ia/holograma-core.js'], bundle: true, format: 'esm', outfile: '/tmp/holo-core.bundle.mjs', logLevel: 'error' });
const H = await import('/tmp/holo-core.bundle.mjs');
let fails = 0; const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) fails++; };
const at = (y, mo, d, h, mi = 0) => new Date(y, mo - 1, d, h, mi);
// franjas
const cases = [[4, 59, 'noche'], [5, 0, 'manana'], [11, 59, 'manana'], [12, 0, 'tarde'], [18, 59, 'tarde'], [19, 0, 'noche'], [23, 59, 'noche'], [0, 0, 'noche'], [3, 30, 'noche']];
for (const [h, m, s] of cases) ok(H.slotOf(at(2026, 12, 4, h, m)) === s, `${h}:${String(m).padStart(2, '0')} → ${s}`);
// cuándo saluda (sin límite diario): arranque en frío siempre; al volver, solo tras ≥5 min fuera y ≥60 s desde el último
const MIN = 60e3;
ok(H.shouldGreet({ kind: 'cold' }), 'abrir DUNA (arranque en frío) siempre saluda');
ok(H.shouldGreet({ kind: 'cold', sinceLastMs: 5000 }), 'abrir DUNA otra vez enseguida también saluda (sin límite de 3 al día)');
let cnt = 0; for (let i = 0; i < 10; i++) if (H.shouldGreet({ kind: 'cold', sinceLastMs: 1000 })) cnt++; ok(cnt === 10, '10 aperturas seguidas = 10 saludos');
ok(!H.shouldGreet({ kind: 'resume', hiddenMs: 30e3 }), 'volver tras 30 s fuera: NO (cambio rápido de app)');
ok(!H.shouldGreet({ kind: 'resume', hiddenMs: 4 * MIN + 59e3 }), 'volver tras 4 min 59 s: NO');
ok(H.shouldGreet({ kind: 'resume', hiddenMs: 5 * MIN }), 'volver tras 5 min exactos: SÍ');
ok(H.shouldGreet({ kind: 'resume', hiddenMs: 3 * 3600e3 }), 'volver tras 3 h: SÍ');
ok(!H.shouldGreet({ kind: 'resume', hiddenMs: 10 * MIN, sinceLastMs: 20e3 }), 'volver tras 10 min pero habiendo saludado hace 20 s: NO');
ok(!H.shouldGreet({ kind: 'cold', enabled: false }) && !H.shouldGreet({ kind: 'resume', hiddenMs: 1e9, enabled: false }), 'con el interruptor apagado nunca saluda');
// texto
const n = at(2026, 12, 4, 7, 15);
let g = H.compose({ name: 'Miguel Andrés Losada', unread: 0 }, n);
ok(g.title === 'Buenos días, Miguel' && g.kind === 'consejo' && /Viernes/.test(g.line), 'mañana de viernes: "' + g.title + '" · ' + g.line);
g = H.compose({ name: 'Andres', unread: 3 }, at(2026, 12, 4, 14));
ok(g.title === 'Buenas tardes, Andres' && g.line === 'Tienes 3 chats sin leer.', 'tarde con chats: ' + g.line);
g = H.compose({ name: 'Andres', unread: 1 }, at(2026, 12, 4, 14)); ok(g.line === 'Tienes 1 chat sin leer.', 'singular');
g = H.compose({ name: 'Andres', unread: 2, reminders: [{ text: 'Llamar a la tía', at: at(2026, 12, 4, 15, 30).toISOString() }, { text: 'Ya pasó', at: at(2026, 12, 4, 8).toISOString() }] }, at(2026, 12, 4, 14));
ok(g.kind === 'recordatorio' && /3:30/.test(g.line) && /Llamar a la tía/.test(g.line) && !/Ya pasó/.test(g.line), 'recordatorio futuro primero, ignora los pasados: ' + g.line);
g = H.compose({ name: '', unread: 0 }, at(2026, 12, 4, 21)); ok(g.title === 'Buenas noches' && g.slot === 'noche', 'sin nombre: "' + g.title + '"');
g = H.compose({ name: 'Ana', reminders: [{ text: 'x'.repeat(120), at: at(2026, 12, 4, 22).toISOString() }] }, at(2026, 12, 4, 21)); ok(g.line.length <= 60, 'recordatorio largo se recorta (' + g.line.length + ')');
for (const s of ['manana', 'tarde', 'noche']) for (let d = 0; d < 7; d++) { const x = new Date(2026, 11, 6 + d, s === 'manana' ? 8 : s === 'tarde' ? 14 : 21); const t = H.tipOf(s, x); if (!t || t.length > 70) ok(false, 'consejo largo/vacío ' + s + d); }
ok(true, 'los 21 consejos existen y son cortos (≤70)');
g = H.compose({ name: 'Andres' }, n); const ms = H.duration(g); ok(ms >= 3600 && ms <= 4600, 'duración ' + ms + ' ms (3,6–4,6 s)');
console.log(fails ? `\n${fails} FALLAS` : '\nTODO OK'); process.exit(fails ? 1 : 0);
