// Empaqueta docs/ como bundle de actualización para la APK (Capgo modo manual) y escribe docs/ota/manifest.json.
// Uso: node tools/build.mjs && node tools/ota.mjs   (o: node tools/publish.mjs, que hace ambas cosas)
// Resultado (servido gratis por GitHub Pages):
//   docs/ota/duna-<versión>.zip  → index.html en la raíz del zip, sin la carpeta ota/
//   docs/ota/manifest.json       → { version, url, checksum (SHA-256 del zip), size, minNative, apk, date }
// minNative/apk salen de tools/ota.config.json: súbelo SOLO cuando el código web necesite algo nativo nuevo (plugin, permiso…).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

const DOCS = 'docs', OTA = path.join(DOCS, 'ota');
const BASE = process.env.DUNA_OTA_BASE || 'https://andresrivera9426-sketch.github.io/duna/ota/';
const cfg = JSON.parse(fs.readFileSync('tools/ota.config.json', 'utf8'));
const sw = fs.readFileSync(path.join(DOCS, 'sw.js'), 'utf8');
const version = process.env.DUNA_OTA_VERSION || (sw.match(/duna-(\d{12})/) || [])[1];
if (!version) throw new Error('No encuentro la versión en docs/sw.js: corre antes node tools/build.mjs');

// Lista de archivos (orden fijo) sin ota/ ni 404.html (la app nativa no los usa)
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d).sort()) { const p = path.join(d, f), r = path.relative(DOCS, p).split(path.sep).join('/'); if (r === 'ota' || r === '404.html') continue; fs.statSync(p).isDirectory() ? walk(p) : files.push(r); } })(DOCS);
if (!files.includes('index.html')) throw new Error('falta index.html');

// ZIP mínimo (deflate) con fecha fija: el mismo contenido produce el mismo checksum
const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = b => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const parts = [], central = []; let off = 0; const DT = 0x0021, DD = 0x5A61; // 2025-03-01 00:01
for (const r of files) {
  // Solo para probar el rollback: DUNA_OTA_BROKEN=1 empaqueta un app.js que falla al arrancar (la web publicada no cambia)
  const raw = process.env.DUNA_OTA_BROKEN && r === 'app.js' ? Buffer.from("throw new Error('bundle roto de prueba');\n") : fs.readFileSync(path.join(DOCS, r)), name = Buffer.from(r), crc = crc32(raw);
  let data = zlib.deflateRawSync(raw, { level: 9 }), method = 8; if (data.length >= raw.length) { data = raw; method = 0; }
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(method, 8); lh.writeUInt16LE(DT, 10); lh.writeUInt16LE(DD, 12);
  lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(name.length, 26);
  const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(method, 10); ch.writeUInt16LE(DT, 12); ch.writeUInt16LE(DD, 14);
  ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(off, 42);
  parts.push(lh, name, data); central.push(ch, name); off += 30 + name.length + data.length;
}
const cd = Buffer.concat(central), end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
const zip = Buffer.concat([...parts, cd, end]);
const checksum = crypto.createHash('sha256').update(zip).digest('hex');

fs.mkdirSync(OTA, { recursive: true });
const zipName = `duna-${version}.zip`;
fs.writeFileSync(path.join(OTA, zipName), zip);
// Conserva solo los últimos `keep` zips (un teléfono puede estar descargando el anterior)
const zips = fs.readdirSync(OTA).filter(f => /^duna-\d{12}\.zip$/.test(f)).sort();
for (const f of zips.slice(0, Math.max(0, zips.length - (cfg.keep || 2)))) fs.rmSync(path.join(OTA, f));
const manifest = { app: 'co.duna.app', version, url: BASE + zipName, checksum, size: zip.length, files: files.length, minNative: cfg.minNative, apk: cfg.apk?.url ? cfg.apk : null, date: new Date().toISOString() };
fs.writeFileSync(path.join(OTA, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('ota', version, zipName, (zip.length / 1024).toFixed(1) + ' KB', files.length, 'archivos', 'sha256', checksum.slice(0, 12) + '…', 'minNative', cfg.minNative);
