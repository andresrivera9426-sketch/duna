// Unidad: YouTube Premium (modo, dominio del reproductor, URL de YouTube con minuto, etiqueta). node tests/ytpremium-unit.mjs
import assert from 'node:assert/strict';
const store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
globalThis.location = { origin: 'https://localhost' }; globalThis.matchMedia = q => ({ matches: false });
globalThis.window = globalThis; globalThis.document = { createElement: () => ({}), addEventListener() {} }; globalThis.addEventListener = () => {};
import { build } from 'esbuild'; import fs from 'node:fs';
// state.js/ui.js dependen del navegador: se empaqueta ytpremium.js con sustitutos mínimos de esos dos módulos
const stub = { name: 'stub', setup(b) { b.onResolve({ filter: /services\/state\.js$|\/ui\.js$/ }, a => ({ path: a.path, namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, a => ({ loader: 'js', contents: /state/.test(a.path) ? 'export const S = { prefs: {} }; export const savePrefs = () => {};' : 'export const h = (t, p, ...c) => ({ t, p, c }); export const icon = () => null;' })); } };
const out = await build({ entryPoints: ['src/shared/ytpremium.js'], bundle: true, format: 'esm', write: false, plugins: [stub] });
fs.writeFileSync('/tmp/ytpremium-bundle.mjs', out.outputFiles[0].text + '\nexport const __S = S;');
const Y = await import('/tmp/ytpremium-bundle.mjs'); const S = Y.__S;
let n = 0; const t = (m, f) => { f(); n++; console.log('✔ ' + m); };
S.prefs = {};
t('Por defecto: sin Premium, modo normal, embed nocookie, etiqueta de anuncios', () => { assert.equal(Y.ytMode(), 'normal'); assert.equal(Y.ytEmbedHost(), 'www.youtube-nocookie.com'); assert.equal(Y.adsLabel(), 'Puede incluir anuncios de la plataforma'); });
t('URL de YouTube con minuto, sin minuto y Shorts', () => { assert.equal(Y.ytUrl('abc'), 'https://www.youtube.com/watch?v=abc'); assert.equal(Y.ytUrl('abc', { t: 3 }), 'https://www.youtube.com/watch?v=abc'); assert.equal(Y.ytUrl('abc', { t: 125.7 }), 'https://www.youtube.com/watch?v=abc&t=125s'); assert.equal(Y.ytUrl('abc', { vert: true, t: 50 }), 'https://www.youtube.com/shorts/abc'); });
t('Web con Premium: reproductor www.youtube.com', () => { S.prefs.yt = { premium: true, app: false, web: true }; assert.equal(Y.ytMode(), 'web'); assert.equal(Y.ytEmbedHost(), 'www.youtube.com'); assert.match(Y.ytEmbed('abc'), /^https:\/\/www\.youtube\.com\/embed\/abc\?.*enablejsapi=1/); assert.match(Y.adsLabel(), /^Sin anuncios si en este navegador/); });
t('Web con Premium apagando la opción: vuelve a nocookie', () => { S.prefs.yt = { premium: true, app: false, web: false }; assert.equal(Y.ytMode(), 'normal'); assert.equal(Y.ytEmbedHost(), 'www.youtube-nocookie.com'); });
t('Modo app: etiqueta "Sin anuncios con tu YouTube Premium"', () => { S.prefs.yt = { premium: true, app: true, web: false }; assert.equal(Y.ytMode(), 'app'); assert.match(Y.adsLabel(), /^Sin anuncios con tu YouTube Premium/); });
t('App nativa: nunca www.youtube.com insertado (el WebView no comparte sesión)', () => { globalThis.Capacitor = { isNativePlatform: () => true }; S.prefs.yt = { premium: true, app: false, web: true }; assert.equal(Y.ytMode(), 'normal'); assert.equal(Y.ytEmbedHost(), 'www.youtube-nocookie.com'); S.prefs.yt = { premium: true }; assert.equal(Y.ytMode(), 'app'); assert.equal(Y.adsLabel(), 'Sin anuncios con tu YouTube Premium'); });
t('Sin Premium declarado nada cambia aunque haya opciones', () => { S.prefs.yt = { premium: false, app: true, web: true }; assert.equal(Y.ytMode(), 'normal'); assert.equal(Y.adsLabel(), 'Puede incluir anuncios de la plataforma'); });
console.log(`${n} pruebas OK`);
