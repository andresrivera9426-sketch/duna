// Vista previa de documentos DENTRO de DUNA (sin enlaces externos). Se descarga solo al abrir un documento.
// PDF con pdf.js (página a página, bajo demanda) · Word/Excel/PowerPoint leyendo el XML del archivo (sin librerías) · texto y CSV.
import { h, icon, fmtSize, toast, esc } from './ui.js';

const CSS = `
.dv{position:fixed;inset:0;z-index:70;background:var(--bg);color:var(--ink);display:flex;flex-direction:column;animation:fade .15s}
.dv-head{display:flex;align-items:center;gap:.4rem;padding:calc(env(safe-area-inset-top) + .4rem) .5rem .45rem;background:var(--panel);border-bottom:1px solid var(--line)}
.dv-head .t{flex:1;min-width:0;line-height:1.2}.dv-head .t b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dv-head .t small{color:var(--ink3);font-size:.78rem}
.dv button.ib{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;color:var(--ink)}
.dv button.ib:active{background:var(--panel2)}
.dv-body{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:12px;overscroll-behavior:contain}
.dv-page{margin:0 auto 12px;background:#fff;box-shadow:var(--shadow-s);border-radius:6px;overflow:hidden;position:relative}
.dv-page canvas{display:block;width:100%;height:auto}
.dv-page .pn{position:absolute;right:8px;bottom:6px;font-size:.72rem;color:#555;background:#fffc;border-radius:6px;padding:0 6px}
.dv-doc{max-width:760px;margin:0 auto;background:var(--panel);border-radius:14px;padding:18px 20px;box-shadow:var(--shadow-s);line-height:1.5;overflow-wrap:anywhere}
.dv-doc h3{margin:.8em 0 .3em}.dv-doc p{margin:.35em 0}
.dv-doc table,.dv-sheet table{border-collapse:collapse;font-size:.86rem;margin:.5em 0}
.dv-doc td,.dv-sheet td,.dv-sheet th{border:1px solid var(--line);padding:4px 8px;vertical-align:top}
.dv-sheet{overflow:auto;background:var(--panel);border-radius:12px;max-width:100%}
.dv-sheet th{background:var(--panel2);position:sticky;top:0;font-weight:700}
.dv-tabs{display:flex;gap:6px;overflow:auto;margin-bottom:8px}
.dv-tabs button{padding:.35rem .8rem;border-radius:999px;background:var(--panel);border:1px solid var(--line);white-space:nowrap}
.dv-tabs button.on{background:var(--brand);color:#fff;border-color:var(--brand)}
.dv-slide{max-width:760px;margin:0 auto 12px;background:var(--panel);border-radius:14px;padding:16px 18px;box-shadow:var(--shadow-s);aspect-ratio:16/9;overflow:auto}
.dv-slide small{color:var(--ink3)}
.dv-pre{white-space:pre-wrap;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.85rem;background:var(--panel);border-radius:12px;padding:14px;max-width:900px;margin:0 auto}
.dv-msg{max-width:420px;margin:15vh auto;text-align:center;color:var(--ink2)}
.dv-ia{max-width:760px;margin:0 auto 12px;background:var(--panel);border:1.5px solid color-mix(in srgb,var(--brand) 35%,transparent);border-radius:14px;padding:12px 14px;white-space:pre-wrap;line-height:1.45}
.dv-zoom{position:absolute;right:12px;bottom:calc(env(safe-area-inset-bottom) + 14px);display:flex;gap:6px;z-index:2}
.dv-zoom button{width:44px;height:44px;border-radius:50%;background:var(--panel);box-shadow:var(--shadow);font-size:1.3rem;font-weight:700;color:var(--ink)}
`;
let styled = false;
import { docType } from './doctype.js';
/** opts: { name, mime, size, pages, sub, getBlob:()=>Promise<Blob>, onDownload, onForward, onPages(n) } */
export async function openDoc(opts) {
  if (!styled) { document.head.append(h('style', null, CSS)); styled = true; }
  const t = docType(opts.mime, opts.name);
  const sub = h('small', null, [t.label, opts.pages ? opts.pages + (opts.pages === 1 ? ' página' : ' páginas') : null, opts.size ? fmtSize(opts.size) : null].filter(Boolean).join(' · '));
  const body = h('div', { class: 'dv-body' }, h('div', { class: 'dv-msg' }, h('div', { class: 'spinner' }), h('p', null, 'Abriendo ' + (opts.name || 'documento') + '…')));
  const iaB = h('button', { class: 'ib', 'aria-label': 'Resumir con IA DUNA', title: 'Resumir con IA DUNA' }, icon('sparkle', 22));
  const root = h('div', { class: 'viewer dv', role: 'dialog', 'aria-label': 'Documento ' + (opts.name || '') },
    h('div', { class: 'dv-head' }, h('button', { class: 'ib', 'aria-label': 'Cerrar documento', onclick: () => close() }, icon('x', 22)), h('div', { class: 't' }, h('b', null, opts.name || 'Documento'), sub, opts.sub ? h('small', { class: 'how' }, ' · ' + opts.sub) : null),
      iaB, opts.onDownload ? h('button', { class: 'ib', 'aria-label': 'Descargar', title: 'Descargar', onclick: () => opts.onDownload() }, icon('download', 22)) : null,
      opts.onForward ? h('button', { class: 'ib', 'aria-label': 'Reenviar', title: 'Reenviar a otro chat', onclick: () => { close(); setTimeout(opts.onForward, 60); } }, icon('forward', 22)) : null), body);
  document.body.append(root);
  let closed = false; const native = !!window.Capacitor?.isNativePlatform?.();
  if (!native) history.pushState({ dv: 1 }, '', location.href);
  const onPop = () => close(true); if (!native) addEventListener('popstate', onPop);
  const onKey = e => { if (e.key === 'Escape' && !document.querySelector('.sheet-wrap')) { e.stopImmediatePropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  function close(fromPop) { if (closed) return; closed = true; document.removeEventListener('keydown', onKey, true); removeEventListener('popstate', onPop); if (!native && !fromPop && history.state?.dv) history.back(); root.remove(); pdfDoc?.destroy?.(); }
  let pdfDoc = null, textForIA = '', blob = null;
  try {
    blob = await opts.getBlob();
    if (closed) return;
    if (t.label === 'PDF') { pdfDoc = await renderPdf(blob, body, n => { if (!opts.pages) { opts.pages = n; sub.textContent = ['PDF', n + (n === 1 ? ' página' : ' páginas'), opts.size ? fmtSize(opts.size) : null].filter(Boolean).join(' · '); opts.onPages?.(n); } }); }
    else if (t.label === 'Word' && /docx$/i.test(opts.name || '') || /wordprocessingml/.test(opts.mime || '')) textForIA = await renderDocx(blob, body);
    else if (t.label === 'Excel' && !/csv/i.test(opts.mime + opts.name)) textForIA = await renderXlsx(blob, body);
    else if (t.label === 'PowerPoint' && (/pptx$/i.test(opts.name || '') || /presentationml/.test(opts.mime || ''))) textForIA = await renderPptx(blob, body);
    else if (/csv/i.test((opts.mime || '') + (opts.name || ''))) textForIA = renderCsv(await blob.text(), body);
    else if (t.label === 'Texto' || /json|xml/.test(opts.mime || '')) { textForIA = (await blob.slice(0, 1_000_000).text()); body.innerHTML = ''; body.append(h('pre', { class: 'dv-pre' }, textForIA)); }
    else if (t.label === 'Imagen') { body.innerHTML = ''; body.append(h('img', { src: URL.createObjectURL(blob), alt: opts.name, style: { maxWidth: '100%', display: 'block', margin: '0 auto' } })); }
    else { body.innerHTML = ''; body.append(h('div', { class: 'dv-msg' }, h('p', null, `DUNA no puede mostrar archivos de tipo “${t.label}” por dentro.`), opts.onDownload ? h('button', { class: 'btn primary', onclick: () => opts.onDownload() }, icon('download', 18), ' Descargar') : null)); iaB.hidden = true; }
  } catch (e) { body.innerHTML = ''; body.append(h('div', { class: 'dv-msg' }, h('p', null, 'No se pudo abrir el documento: ' + (e?.message || e)))); }
  iaB.onclick = async () => {
    if (!blob) return; iaB.disabled = true; const box = h('div', { class: 'dv-ia' }, '✨ IA DUNA está leyendo el documento…'); body.prepend(box); body.scrollTop = 0;
    try {
      const ia = await import('../features/ia/ia.js'); if (!(await ia.iaConsent())) { box.remove(); iaB.disabled = false; return; }
      const r = t.label === 'PDF' && blob.size < 6e6 ? await ia.askIA('doc', { doc: { m: 'application/pdf', d: await ia.blobB64(blob) } })
        : textForIA ? await ia.askIA('doc', { doc: { m: 'text/plain', d: await ia.blobB64(new Blob([textForIA.slice(0, 60000)], { type: 'text/plain' })) } }) : null;
      box.textContent = r?.text ? '✨ IA DUNA · resumen\n\n' + r.text : 'IA DUNA no pudo leer este documento.';
    } catch (e) { box.textContent = '⚠️ ' + e.message; }
    iaB.disabled = false;
  };
  return { close };
}

// ---------- PDF ----------
async function renderPdf(blob, body, onPages) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.mjs', document.baseURI).href;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise;
  onPages(doc.numPages);
  body.innerHTML = ''; let zoom = 1;
  const first = await doc.getPage(1); const vp1 = first.getViewport({ scale: 1 });
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) { const el = h('div', { class: 'dv-page', dataset: { n: i }, style: { maxWidth: '900px', aspectRatio: `${vp1.width} / ${vp1.height}` } }, h('span', { class: 'pn' }, `${i} / ${doc.numPages}`)); pages.push(el); body.append(el); }
  const draw = async el => {
    if (el._done === zoom) return; el._done = zoom; const n = +el.dataset.n; const pg = n === 1 ? first : await doc.getPage(n);
    const vp0 = pg.getViewport({ scale: 1 }); el.style.aspectRatio = `${vp0.width} / ${vp0.height}`;
    const scale = Math.min(3, (el.clientWidth * Math.min(2, devicePixelRatio || 1)) / vp0.width); const vp = pg.getViewport({ scale });
    const cv = h('canvas', { width: Math.floor(vp.width), height: Math.floor(vp.height) });
    await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp, canvas: cv }).promise;
    el.querySelector('canvas')?.remove(); el.prepend(cv);
  };
  const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && draw(e.target).catch(() => {})), { root: body, rootMargin: '600px 0px' });
  pages.forEach(p => io.observe(p));
  const z = d => { zoom = Math.max(1, Math.min(3, zoom + d)); pages.forEach(p => { p.style.maxWidth = 900 * zoom + 'px'; p.style.width = zoom > 1 ? 100 * zoom + '%' : ''; p._done = 0; }); pages.filter(p => { const r = p.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight * 2; }).forEach(p => draw(p).catch(() => {})); };
  body.parentElement.append(h('div', { class: 'dv-zoom' }, h('button', { 'aria-label': 'Alejar', onclick: () => z(-0.5) }, '−'), h('button', { 'aria-label': 'Acercar', onclick: () => z(0.5) }, '+')));
  return doc;
}
// ---------- Office (ZIP + XML, sin librerías) ----------
export async function unzip(blob) {
  const buf = await blob.arrayBuffer(), dv = new DataView(buf); let e = buf.byteLength - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('archivo dañado');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const files = new Map(), td = new TextDecoder();
  for (let i = 0; i < n; i++) { const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    files.set(td.decode(new Uint8Array(buf, p + 46, nl)), { method, csize, lho }); p += 46 + nl + xl + cl; }
  const read = async name => { const f = files.get(name); if (!f) return null; const a = f.lho + 30 + dv.getUint16(f.lho + 26, true) + dv.getUint16(f.lho + 28, true); const data = new Uint8Array(buf, a, f.csize);
    if (f.method === 0) return td.decode(data); return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); };
  return { files, read };
}
const xml = s => new DOMParser().parseFromString(s, 'application/xml');
const kids = (el, tag) => [...el.children].filter(c => c.tagName === tag);
async function renderDocx(blob, body) {
  const z = await unzip(blob); const d = xml(await z.read('word/document.xml')); const b = d.getElementsByTagName('w:body')[0];
  const out = h('div', { class: 'dv-doc' }); let plain = '';
  const para = p => { const st = p.getElementsByTagName('w:pStyle')[0]?.getAttribute('w:val') || ''; const el = h(/^(Heading|Ttulo|Título|Title)/i.test(st) ? 'h3' : 'p');
    for (const r of p.getElementsByTagName('w:r')) { const bold = r.getElementsByTagName('w:b').length > 0, it = r.getElementsByTagName('w:i').length > 0; let txt = '';
      for (const c of r.children) { if (c.tagName === 'w:t') txt += c.textContent; else if (c.tagName === 'w:tab') txt += '\t'; else if (c.tagName === 'w:br') txt += '\n'; }
      if (!txt) continue; plain += txt; el.append(bold ? h('b', null, txt) : it ? h('i', null, txt) : txt); }
    plain += '\n'; return el; };
  for (const c of b?.children || []) {
    if (c.tagName === 'w:p') out.append(para(c));
    else if (c.tagName === 'w:tbl') { const tb = h('table'); for (const tr of kids(c, 'w:tr')) tb.append(h('tr', null, kids(tr, 'w:tc').map(tc => h('td', null, kids(tc, 'w:p').map(para))))); out.append(tb); }
  }
  body.innerHTML = ''; body.append(out); return plain;
}
async function renderXlsx(blob, body) {
  const z = await unzip(blob); const ssx = await z.read('xl/sharedStrings.xml'); const ss = ssx ? [...xml(ssx).getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join('')) : [];
  const wb = xml(await z.read('xl/workbook.xml')); const names = [...wb.getElementsByTagName('sheet')].map(s => s.getAttribute('name'));
  const sheets = [...z.files.keys()].filter(f => /^xl\/worksheets\/sheet\d+\.xml$/.test(f)).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)));
  const tabs = h('div', { class: 'dv-tabs' }), wrap = h('div', { class: 'dv-sheet' }); let plain = '';
  const col = r => { let n = 0; for (const ch of r.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  const show = async k => { tabs.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === k)); const d = xml(await z.read(sheets[k])); const rows = [...d.getElementsByTagName('row')].slice(0, 300); let maxc = 0;
    const grid = rows.map(r => { const a = []; for (const c of r.getElementsByTagName('c')) { const i = col(c.getAttribute('r') || 'A'); if (i > 40) continue; const v = c.getElementsByTagName('v')[0]?.textContent ?? c.getElementsByTagName('t')[0]?.textContent ?? ''; a[i] = c.getAttribute('t') === 's' ? ss[+v] ?? '' : v; maxc = Math.max(maxc, i + 1); } return a; });
    const tb = h('table', null, h('tr', null, h('th'), [...Array(maxc)].map((_, i) => h('th', null, String.fromCharCode(65 + (i % 26))))), grid.map((a, ri) => h('tr', null, h('th', null, String(ri + 1)), [...Array(maxc)].map((_, i) => h('td', null, a[i] ?? '')))));
    wrap.innerHTML = ''; wrap.append(tb); if (k === 0) plain = grid.map(a => a.join('\t')).join('\n'); };
  sheets.forEach((_, k) => tabs.append(h('button', { onclick: () => show(k) }, names[k] || 'Hoja ' + (k + 1))));
  body.innerHTML = ''; if (sheets.length > 1) body.append(tabs); body.append(wrap); await show(0); return plain;
}
async function renderPptx(blob, body) {
  const z = await unzip(blob); const sl = [...z.files.keys()].filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f)).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)));
  body.innerHTML = ''; let plain = '';
  for (const [i, f] of sl.entries()) { const d = xml(await z.read(f)); const ps = [...d.getElementsByTagName('a:p')].map(p => [...p.getElementsByTagName('a:t')].map(t => t.textContent).join('')).filter(Boolean);
    plain += `Diapositiva ${i + 1}\n${ps.join('\n')}\n\n`; body.append(h('div', { class: 'dv-slide' }, h('small', null, `Diapositiva ${i + 1} de ${sl.length}`), ps.map((t, k) => k === 0 ? h('h3', null, t) : h('p', null, t)))); }
  return plain;
}
function renderCsv(txt, body) {
  const sep = (txt.split('\n')[0].match(/;/g) || []).length > (txt.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  const rows = txt.split(/\r?\n/).slice(0, 500).map(l => { const a = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { a.push(cur); cur = ''; } else cur += ch; } a.push(cur); return a; });
  body.innerHTML = ''; body.append(h('div', { class: 'dv-sheet' }, h('table', null, rows.map((r, i) => h('tr', null, r.map(c => h(i ? 'td' : 'th', null, c))))))); return txt.slice(0, 60000);
}
export { esc };
