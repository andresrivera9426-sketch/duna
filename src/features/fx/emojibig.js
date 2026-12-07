// v121 · Emojis grandes «vivos» (como Telegram, pero orgánicos): si el mensaje es SOLO emoji, cada emoji va en su propia capa con
// entrada de caída + aplastamiento (squash & stretch), un movimiento propio según el tipo (latido, carcajada, llama, llanto, sueño,
// rabia…), ritmo un poco distinto entre emojis (nada mecánico) y una sombra blanda en el «piso» que crece y se encoge al rebotar.
// 1 emoji = enorme, 2 = grande, 3 = mediano; más de 3 = tamaño grande normal. Tocar = se repite la animación. CSS puro (60 fps,
// sin JS por cuadro); se queda quieto con «Reducir movimiento». Arte = los emojis del sistema del teléfono (no se incluye ninguno).
import { h } from '../../shared/ui.js';
import { emojiAnim } from './prefs.js';
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
export const graphemes = t => (seg ? [...seg.segment(t)].map(s => s.segment) : Array.from(t)).filter(g => g.trim());
// variación «orgánica» estable por posición y emoji (igual en cada repintado, distinta entre emojis)
const jit = (g, i) => { let x = i * 977; for (const c of g) x = (x * 31 + c.codePointAt(0)) % 9973; return (x % 1000) / 1000; };
export function emojiBig(text) {
  const gs = graphemes(text || ''); const n = gs.length;
  const box = h('div', { class: 'txt big aemo n' + Math.min(n, 4), dataset: { ea: emojiAnim(text) } });
  gs.forEach((g, i) => { const r = jit(g, i); const s = h('span', { class: 'eo', dataset: { ea: emojiAnim(g) } }, h('span', { class: 'eg2' }, g));
    s.style.cssText = `--i:${i};--r:${(r * .5 + .85).toFixed(2)};--tilt:${((r - .5) * 10).toFixed(1)}deg`; box.append(s); });
  if (n <= 3) box.addEventListener('click', e => { e.stopPropagation(); box.classList.remove('rp'); void box.offsetWidth; box.classList.add('rp'); });
  return box;
}
