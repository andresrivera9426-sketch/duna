// Utilidades para probar la APK en el emulador vía adb + Chrome DevTools Protocol del WebView.
import { execSync } from 'node:child_process';
export const adb = (c, o = {}) => execSync('adb ' + c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], ...o }).trim();
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const PKG = 'co.duna.app';
export async function attach(timeout = 30000) {
  const t0 = Date.now(); let pid = '', list = null;
  while (Date.now() - t0 < timeout) {
    try { pid = adb('shell pidof ' + PKG); } catch { pid = ''; }
    if (pid) { try { adb(`forward tcp:9333 localabstract:webview_devtools_remote_${pid}`); list = await fetch('http://127.0.0.1:9333/json').then(r => r.json()); } catch { list = null; } }
    const pg = list?.find(p => p.type === 'page' && p.url.startsWith('https://localhost'));
    if (pg) return cdp(pg.webSocketDebuggerUrl);
    await sleep(40);
  }
  throw new Error('no WebView');
}
export function cdp(url) {
  const ws = new WebSocket(url); let id = 0; const pend = new Map(), handlers = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const [res, rej] = pend.get(m.id); pend.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); } else handlers.forEach(h => h(m)); };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, [res, rej]); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  return new Promise((res, rej) => { ws.onopen = () => res({ send, ev, on: h => handlers.push(h), close: () => ws.close() }); ws.onerror = rej; });
}
export async function waitFor(c, expr, timeout = 30000, step = 40) { const t0 = Date.now(); while (Date.now() - t0 < timeout) { try { if (await c.ev(expr)) return Date.now() - t0; } catch {} await sleep(step); } throw new Error('timeout: ' + expr); }
export function shot(file) { execSync(`adb exec-out screencap -p > ${file}`); }
