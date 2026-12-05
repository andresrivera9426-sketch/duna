// Capturas y video de los efectos: node tests/shots-v117.mjs  → /workspace/duna-entrega/capturas/v117/
import puppeteer, { KnownDevices } from 'puppeteer-core'; import fs from 'node:fs'; import { execSync } from 'node:child_process';
const URL = process.argv[2] || 'http://localhost:8088/'; const OUT = '/workspace/duna-entrega/capturas/v117'; fs.mkdirSync(OUT + '/frames', { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
const p = await br.newPage(); await p.emulate(KnownDevices['Pixel 5']);
await p.goto(URL, { waitUntil: 'networkidle2' }); await p.waitForSelector('#f-user'); await p.type('#f-user', 'prueba_ia_a_mwehcbaf'); await p.type('#f-pass', 'Duna-Prueba-2026!'); await p.click('#f-submit');
await p.waitForSelector('.chat-row[data-chat]', { timeout: 90000 }); await sleep(1500); await p.evaluate(() => document.querySelectorAll('.sheet-wrap').forEach(x => x.remove()));
const direct = await p.evaluate(() => [...window.__duna.S.chats.values()].find(c => c.type === 'direct' && c.other_id)?.id);
await p.evaluate(id => { location.hash = '#/c/' + id; }, direct); await p.waitForSelector('#msg-input'); await sleep(1500);
await p.evaluate(() => { const S = window.__duna.S; S.prefs.fx = { ...(S.prefs.fx || {}), snd: false, vib: false }; });
const ids = ['confetti', 'fireworks', 'hearts', 'fire', 'lightning', 'butterflies', 'leaves', 'shake', 'stars', 'bubbles', 'notes', 'neon', 'snow'];
const rec = await p.screencast({ path: OUT + '/efectos-demo.webm', speed: 1 });
for (const id of ids) { await p.evaluate(i => window.__duna.playFx(i, { from: 'preview' }), id); for (const t of [0.5, 1.4, 2.3]) { await sleep(t === 0.5 ? 500 : 900); await p.screenshot({ path: `${OUT}/frames/${id}-${t}.png` }); } await sleep(2300); }
await rec.stop(); await br.close();
// montaje: 13 efectos × 3 instantes
const files = []; for (const id of ids) for (const t of [0.5, 1.4, 2.3]) files.push(`${OUT}/frames/${id}-${t}.png`);
fs.writeFileSync('/tmp/list.txt', ids.map(id => `file '${OUT}/frames/${id}-1.4.png'\nduration 0.6`).join('\n'));
for (const id of ids) execSync(`ffmpeg -y -loglevel error -i ${OUT}/frames/${id}-0.5.png -i ${OUT}/frames/${id}-1.4.png -i ${OUT}/frames/${id}-2.3.png -filter_complex "[0]scale=300:-1[a];[1]scale=300:-1[b];[2]scale=300:-1[c];[a][b][c]hstack=3" ${OUT}/frames/m-${id}.png`);
execSync(`ffmpeg -y -loglevel error ${ids.map(id => `-i ${OUT}/frames/m-${id}.png`).join(' ')} -filter_complex "${ids.map((_, i) => `[${i}]`).join('')}vstack=${ids.length}" ${OUT}/montaje-efectos.png`);
console.log('listo');
