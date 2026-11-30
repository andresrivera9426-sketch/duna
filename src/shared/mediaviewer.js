// Visor integrado de fotos y videos (se carga solo al abrir una foto o video: no pesa en el arranque).
// items: [{ kind:'image'|'video', src:(onProgress)=>Promise<url>, pv?:()=>Promise<url>, poster?:dataURL, title, sub, caption, dur }]
// opts: { onclose, onDownload(item), onForward(item), autoplay }
import { h, icon, fmtDur, toast } from './ui.js';

const CSS = `
.mv{position:fixed;inset:0;z-index:70;background:#000;color:#fff;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;animation:fade .15s}
.mv-bg{position:absolute;inset:0;background:#000;transition:opacity .2s}
.mv-track{position:absolute;inset:0;display:flex;will-change:transform}
.mv-track.anim{transition:transform .26s cubic-bezier(.2,.8,.2,1)}
.mv-slide{flex:0 0 100%;height:100%;position:relative;display:grid;place-items:center;overflow:hidden;background:center/contain no-repeat}
.mv-slide.ph::before{content:"";position:absolute;inset:0;background:inherit;filter:blur(18px);transform:scale(1.1);opacity:.65}
.mv-slide.anim{transition:transform .22s}
.mv-img,.mv-video{position:relative;max-width:100%;max-height:100%;object-fit:contain;transform-origin:0 0;will-change:transform}
.mv-img.zanim{transition:transform .22s}
.mv-video{width:100%;height:100%}
.mv-head,.mv-ctlwrap{position:absolute;left:0;right:0;z-index:2;transition:opacity .2s,transform .2s}
.mv-head{top:0;display:flex;align-items:center;gap:.3rem;padding:calc(env(safe-area-inset-top) + .35rem) .4rem .9rem;background:linear-gradient(#000a,#0000)}
.mv-head .t{flex:1;min-width:0;line-height:1.2}.mv-head .t b{display:block;font-size:.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mv-head .t small{opacity:.75;font-size:.78rem}
.mv button{background:none;border:0;color:#fff;display:grid;place-items:center;width:42px;height:42px;border-radius:50%;cursor:pointer}
.mv button:active{background:#fff2}
.mv-n{font-size:.8rem;opacity:.8;padding:0 .3rem;font-variant-numeric:tabular-nums}
.mv-ctlwrap{bottom:0;padding:1.4rem .6rem calc(env(safe-area-inset-bottom) + .5rem);background:linear-gradient(#0000,#000b)}
.mv-cap{font-size:.92rem;line-height:1.35;max-height:5.2em;overflow:auto;padding:0 .4rem .4rem;text-align:center;white-space:pre-wrap}
.mv-ctl{display:flex;align-items:center;gap:.15rem}
.mv-ctl[hidden]{display:none}
.mv-ctl .tm{font-size:.78rem;font-variant-numeric:tabular-nums;min-width:2.6em;text-align:center;opacity:.9}
.mv-seek{flex:1;min-width:40px;height:28px;accent-color:var(--brand,#7c5cff);touch-action:none}
.mv-ctl .sp{font-weight:700;font-size:.82rem;width:auto;min-width:42px;padding:0 .3rem;border-radius:14px}
.mv-big{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:1;width:72px!important;height:72px!important;background:#0008!important;backdrop-filter:blur(4px)}
.mv-load{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:1;width:64px;height:64px;border-radius:50%;background:conic-gradient(#fff calc(var(--p,0)*1%),#fff3 0);-webkit-mask:radial-gradient(farthest-side,#0000 calc(100% - 5px),#000 0);mask:radial-gradient(farthest-side,#0000 calc(100% - 5px),#000 0)}
.mv-load.spin{background:conic-gradient(#fff 25%,#fff3 0);animation:spin 0.9s linear infinite}
.mv-err{position:relative;opacity:.8}
.mv.ui-off .mv-head{opacity:0;transform:translateY(-12px);pointer-events:none}
.mv.ui-off .mv-ctlwrap{opacity:0;transform:translateY(12px);pointer-events:none}
.mv.ui-off .mv-big{opacity:0;pointer-events:none}
.mv.rot .mv-slide.cur .mv-video{position:absolute;width:100dvh;height:100dvw;max-width:none;max-height:none;transform:rotate(90deg)}
@keyframes spin{to{transform:translate(-50%,-50%) rotate(360deg)}}
html.mv-open{overflow:hidden}
`;
let styled = false;
const SPEEDS = [1, 1.5, 2, 0.5];

export function openViewer(items, start = 0, opts = {}) {
  if (!styled) { document.head.append(h('style', { id: 'mv-css' }, CSS)); styled = true; }
  let i = Math.max(0, Math.min(items.length - 1, start)), closed = false, uiT = null;
  const root = h('div', { class: 'viewer mv', role: 'dialog', 'aria-label': 'Visor de fotos y videos', tabindex: '-1' });
  const bg = h('div', { class: 'mv-bg' });
  const track = h('div', { class: 'mv-track' });
  const S = items.map((it, k) => ({ it, k, el: h('div', { class: 'mv-slide', dataset: { k } }), on: false, z: { s: 1, x: 0, y: 0 } }));
  track.append(...S.map(s => s.el));
  const tTitle = h('b'), tSub = h('small'), nEl = h('span', { class: 'mv-n' });
  const dlB = opts.onDownload ? h('button', { 'aria-label': 'Descargar', title: 'Descargar', onclick: () => opts.onDownload(items[i]) }, icon('download', 22)) : null;
  const fwB = opts.onForward ? h('button', { 'aria-label': 'Reenviar a otro chat', title: 'Reenviar a otro chat', onclick: () => { const it = items[i]; close(); setTimeout(() => opts.onForward(it), 60); } }, icon('forward', 22)) : null;
  const head = h('div', { class: 'mv-head' }, h('button', { 'aria-label': 'Cerrar visor', class: 'mv-close', onclick: () => close() }, icon('x', 24)), h('div', { class: 't' }, tTitle, tSub), nEl, dlB, fwB);
  const cap = h('div', { class: 'mv-cap' });
  // Controles de video (uno solo, se conecta al video del slide actual)
  const playB = h('button', { 'aria-label': 'Reproducir', class: 'mv-play' }, icon('play', 24));
  const cur = h('span', { class: 'tm' }, '0:00'), dur = h('span', { class: 'tm' }, '0:00');
  const seek = h('input', { type: 'range', class: 'mv-seek', min: 0, max: 1000, value: 0, 'aria-label': 'Posición del video' });
  const spB = h('button', { class: 'sp', 'aria-label': 'Velocidad' }, '1x');
  const muB = h('button', { 'aria-label': 'Silenciar' }, icon('vol', 22));
  const roB = h('button', { 'aria-label': 'Girar pantalla' }, icon('rotate', 22));
  const ctl = h('div', { class: 'mv-ctl', hidden: true }, playB, cur, seek, dur, spB, muB, roB);
  const ctlwrap = h('div', { class: 'mv-ctlwrap' }, cap, ctl);
  root.append(bg, track, head, ctlwrap);
  document.body.append(root);
  document.documentElement.classList.add('mv-open');
  root.focus({ preventScroll: true });

  // Atrás (web): el visor ocupa una entrada del historial, así "Atrás" cierra el visor y no el chat
  const native = !!window.Capacitor?.isNativePlatform?.();
  if (!native) history.pushState({ mv: 1 }, '', location.href);
  const onPop = () => close(true);
  if (!native) addEventListener('popstate', onPop);
  const onKey = e => {
    if (document.querySelector('.sheet-wrap')) return;
    if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); }
    else if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') go(i - 1);
    else if (e.key === ' ' && vid()) { e.preventDefault(); toggle(); }
  };
  document.addEventListener('keydown', onKey, true);
  const W = () => root.clientWidth || innerWidth;
  const place = (dx = 0, anim) => { track.classList.toggle('anim', !!anim); track.style.transform = `translate3d(${-i * W() + dx}px,0,0)`; };
  const onResize = () => { place(); S.forEach(resetZoom); };
  addEventListener('resize', onResize);

  // ----- Slides -----
  function render(s) {
    if (!s || s.on) return; s.on = true;
    const { it, el } = s;
    if (it.poster) { el.style.backgroundImage = `url(${it.poster})`; el.classList.add('ph'); }
    if (it.kind === 'image') {
      const img = h('img', { class: 'mv-img', alt: it.caption || 'Foto', draggable: false, decoding: 'async' });
      const show = u => { img.src = u; if (!img.isConnected) el.append(img); };
      let full = false;
      it.pv?.().then(u => { if (u && !full) show(u); }).catch(() => {});
      it.src().then(u => { const pre = new Image(); pre.onload = () => { full = true; show(u); el.classList.remove('ph'); el.style.backgroundImage = ''; }; pre.onerror = () => fail(el); pre.src = u; }).catch(() => fail(el));
      s.img = img;
    } else {
      const v = h('video', { class: 'mv-video', playsInline: true, preload: 'metadata', 'webkit-playsinline': '' });
      if (it.poster) v.poster = it.poster;
      it.pv?.().then(u => { if (u && !v.src) v.poster = u; }).catch(() => {});
      s.v = v; el.append(v);
      const big = h('button', { class: 'mv-big', 'aria-label': 'Reproducir video' }, icon('play', 34));
      big.onclick = e => { e.stopPropagation(); toggle(); };
      s.big = big; el.append(big);
      ['play', 'pause', 'ended'].forEach(ev => v.addEventListener(ev, () => { if (s === S[i]) syncCtl(); }));
      v.addEventListener('timeupdate', () => s === S[i] && syncTime());
      v.addEventListener('loadedmetadata', () => s === S[i] && syncTime());
      v.addEventListener('loadeddata', () => { el.classList.remove('ph'); el.style.backgroundImage = ''; });
    }
  }
  function fail(el) { el.querySelector('.mv-load')?.remove(); if (!el.querySelector('.mv-err')) el.append(h('p', { class: 'mv-err' }, 'No se pudo cargar el archivo.')); }
  async function loadVideo(s) {
    if (s.vload) return s.vload;
    const ring = h('div', { class: 'mv-load spin' }); s.el.append(ring); s.big && (s.big.hidden = true);
    s.vload = s.it.src(p => { ring.classList.remove('spin'); ring.style.setProperty('--p', Math.round(p * 100)); })
      .then(u => { s.v.src = u; ring.remove(); s.big && (s.big.hidden = false); return true; })
      .catch(() => { fail(s.el); s.vload = null; return false; });
    return s.vload;
  }
  const vid = () => S[i]?.v;
  async function toggle() {
    const s = S[i]; if (!s?.v) return;
    if (!s.v.src) { if (!(await loadVideo(s))) return; }
    if (s.v.paused || s.v.ended) { s.v.play().catch(() => {}); } else s.v.pause();
  }
  function syncTime() { const v = vid(); if (!v) return; const d = isFinite(v.duration) ? v.duration : (S[i].it.dur || 0); cur.textContent = fmtDur(v.currentTime || 0); dur.textContent = fmtDur(d); if (!seeking) seek.value = d ? Math.round((v.currentTime / d) * 1000) : 0; }
  function syncCtl() {
    const s = S[i], v = s?.v; ctl.hidden = !v; if (!v) return;
    const playing = !v.paused && !v.ended;
    playB.innerHTML = ''; playB.append(icon(playing ? 'pause' : 'play', 24)); playB.setAttribute('aria-label', playing ? 'Pausar' : 'Reproducir');
    if (s.big) { s.big.innerHTML = ''; s.big.append(icon(playing ? 'pause' : 'play', 34)); s.big.style.opacity = playing ? '0' : ''; }
    spB.textContent = v.playbackRate + 'x';
    muB.innerHTML = ''; muB.append(icon(v.muted ? 'volx' : 'vol', 22)); muB.setAttribute('aria-label', v.muted ? 'Activar sonido' : 'Silenciar');
    syncTime(); bumpUI();
  }
  let seeking = false;
  seek.addEventListener('input', () => { seeking = true; const v = vid(); if (v && isFinite(v.duration)) { v.currentTime = seek.value / 1000 * v.duration; cur.textContent = fmtDur(v.currentTime); } bumpUI(); });
  seek.addEventListener('change', () => { seeking = false; });
  playB.onclick = () => toggle();
  spB.onclick = () => { const v = vid(); if (!v) return; v.playbackRate = SPEEDS[(SPEEDS.indexOf(v.playbackRate) + 1) % SPEEDS.length]; syncCtl(); };
  muB.onclick = () => { const v = vid(); if (!v) return; v.muted = !v.muted; syncCtl(); };
  roB.onclick = async () => {
    const land = (screen.orientation?.type || '').startsWith('landscape') || root.classList.contains('rot');
    try {
      if (land) { root.classList.remove('rot'); await screen.orientation.lock('portrait'); return; }
      if (!document.fullscreenElement) await root.requestFullscreen?.({ navigationUI: 'hide' });
      await screen.orientation.lock('landscape');
    } catch { root.classList.toggle('rot', !land); }
  };
  function bumpUI() { clearTimeout(uiT); root.classList.remove('ui-off'); const v = vid(); if (v && !v.paused) uiT = setTimeout(() => !closed && !vid()?.paused && root.classList.add('ui-off'), 2600); }

  function go(k, anim = true) {
    k = Math.max(0, Math.min(items.length - 1, k));
    if (k !== i) { const old = S[i]; old.v?.pause(); resetZoom(old); old.el.classList.remove('cur'); root.classList.remove('rot'); }
    i = k; place(0, anim);
    [i - 1, i, i + 1].forEach(x => render(S[x]));
    const s = S[i], it = s.it; s.el.classList.add('cur');
    tTitle.textContent = it.title || ''; tSub.textContent = it.sub || '';
    nEl.textContent = items.length > 1 ? `${i + 1} / ${items.length}` : '';
    cap.textContent = it.caption || ''; cap.hidden = !it.caption;
    syncCtl(); if (s.v && !s.v.src) syncTime();
    root.classList.remove('ui-off'); opts.onshow?.(it);
  }

  // ----- Gestos: deslizar (cambiar), arrastrar hacia abajo (cerrar), pellizcar / doble toque (zoom) -----
  const P = new Map(); let g = null, lastTap = 0, tapT = null;
  function applyZoom(s, anim) { if (!s.img) return; s.img.classList.toggle('zanim', !!anim); const { s: z, x, y } = s.z; s.img.style.transform = z === 1 ? '' : `translate(${x}px,${y}px) scale(${z})`; }
  function resetZoom(s) { if (!s) return; s.z = { s: 1, x: 0, y: 0 }; applyZoom(s, false); }
  function clampZ(s) {
    const ox = s.img.offsetLeft, oy = s.img.offsetTop, w = s.img.offsetWidth * s.z.s, hh = s.img.offsetHeight * s.z.s, vw = s.el.clientWidth, vh = s.el.clientHeight;
    s.z.x = w <= vw ? (vw - w) / 2 - ox : Math.max(vw - ox - w, Math.min(-ox, s.z.x));
    s.z.y = hh <= vh ? (vh - hh) / 2 - oy : Math.max(vh - oy - hh, Math.min(-oy, s.z.y));
  }
  function zoomAt(s, ns, cx, cy) { // cx,cy en coordenadas del slide
    ns = Math.max(1, Math.min(5, ns)); const ox = s.img.offsetLeft, oy = s.img.offsetTop;
    const px = (cx - ox - s.z.x) / s.z.s, py = (cy - oy - s.z.y) / s.z.s; s.z.s = ns; s.z.x = cx - ox - px * ns; s.z.y = cy - oy - py * ns;
    if (ns === 1) { s.z.x = 0; s.z.y = 0; } else clampZ(s);
  }
  const rel = (s, e) => { const r = s.el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  root.addEventListener('pointerdown', e => {
    if (e.target.closest('.mv-head, .mv-ctl, .mv-big')) return;
    P.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { root.setPointerCapture(e.pointerId); } catch {}
    const s = S[i];
    if (P.size === 2 && s.img) { const [a, b] = [...P.values()]; g = { mode: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), s0: s.z.s, c: rel(s, { clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }) }; }
    else if (P.size === 1) g = { mode: null, x0: e.clientX, y0: e.clientY, t0: Date.now(), zx: s.z.x, zy: s.z.y, moved: false };
  });
  root.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId) || !g) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const s = S[i];
    if (g.mode === 'pinch' && P.size >= 2) { const [a, b] = [...P.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); zoomAt(s, g.s0 * d / g.d0, g.c[0], g.c[1]); applyZoom(s); return; }
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
    if (!g.mode) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; g.moved = true; g.mode = s.z.s > 1 ? 'pan' : Math.abs(dx) > Math.abs(dy) ? 'h' : 'v'; }
    if (g.mode === 'pan') { s.z.x = g.zx + dx; s.z.y = g.zy + dy; clampZ(s); applyZoom(s); }
    else if (g.mode === 'h') { const edge = (i === 0 && dx > 0) || (i === items.length - 1 && dx < 0); place(edge ? dx / 3 : dx); }
    else if (g.mode === 'v') { s.el.classList.remove('anim'); s.el.style.transform = `translateY(${dy}px) scale(${1 - Math.min(0.25, Math.abs(dy) / 1600)})`; bg.style.opacity = String(Math.max(0.15, 1 - Math.abs(dy) / 380)); head.style.opacity = ctlwrap.style.opacity = '0'; }
  });
  const up = e => {
    if (!P.has(e.pointerId)) return; P.delete(e.pointerId);
    if (!g) return; const s = S[i];
    if (g.mode === 'pinch') { if (P.size === 0) { if (s.z.s < 1.05) resetZoom(s); g = null; } else g = { mode: 'pan', x0: [...P.values()][0].x, y0: [...P.values()][0].y, zx: s.z.x, zy: s.z.y, moved: true }; return; }
    if (P.size) return;
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0, dt = Math.max(1, Date.now() - g.t0);
    if (g.mode === 'h') { const fast = Math.abs(dx) / dt > 0.45; go(Math.abs(dx) > W() * 0.2 || fast ? i + (dx < 0 ? 1 : -1) : i); }
    else if (g.mode === 'v') { if (Math.abs(dy) > 110 || Math.abs(dy) / dt > 0.6) close(); else { s.el.classList.add('anim'); s.el.style.transform = ''; bg.style.opacity = ''; head.style.opacity = ctlwrap.style.opacity = ''; } }
    else if (!g.moved && e.type === 'pointerup') {
      const now = Date.now();
      if (s.img && now - lastTap < 300) { clearTimeout(tapT); lastTap = 0; const [cx, cy] = rel(s, e); zoomAt(s, s.z.s > 1 ? 1 : 2.5, cx, cy); applyZoom(s, true); }
      else { lastTap = now; clearTimeout(tapT); tapT = setTimeout(() => { if (s.v && s.v.src && !s.v.paused) { root.classList.toggle('ui-off'); if (!root.classList.contains('ui-off')) bumpUI(); } else root.classList.toggle('ui-off'); }, s.img ? 300 : 0); }
    }
    g = null;
  };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  root.addEventListener('wheel', e => { const s = S[i]; if (!s.img) return; e.preventDefault(); const [cx, cy] = rel(s, e); zoomAt(s, s.z.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15), cx, cy); applyZoom(s); }, { passive: false });
  root.addEventListener('dblclick', e => e.preventDefault());

  function close(fromPop) {
    if (closed) return; closed = true;
    S.forEach(s => { if (s.v) { s.v.pause(); s.v.removeAttribute('src'); s.v.load?.(); } });
    document.removeEventListener('keydown', onKey, true); removeEventListener('resize', onResize); removeEventListener('popstate', onPop);
    if (!native && !fromPop && history.state?.mv) history.back();
    try { if (document.fullscreenElement) document.exitFullscreen(); screen.orientation?.unlock?.(); } catch {}
    document.documentElement.classList.remove('mv-open');
    root.style.transition = 'opacity .15s'; root.style.opacity = '0'; setTimeout(() => root.remove(), 160);
    opts.onclose?.();
  }
  go(i, false);
  if (opts.autoplay && S[i].v) { toggle(); if (opts.startAt) S[i].v.addEventListener('loadedmetadata', () => { S[i].v.currentTime = opts.startAt; }, { once: true }); }
  return { close, go: k => go(k), get index() { return i; } };
}
