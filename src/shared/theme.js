// Tema claro/oscuro, color de acento y tamaño de letra (se aplica antes de pintar)
import { S } from '../services/state.js';
// Acentos sin exceso de morado: el petróleo de DUNA es el predeterminado
export const ACCENTS = {
  petroleo: { label: 'Petróleo', c: '#0E7C73', d: '#6FD8CB' },
  oceano: { label: 'Océano', c: '#1F6FB2', d: '#7DB8EC' },
  selva: { label: 'Selva', c: '#2E7D32', d: '#86D08A' },
  coral: { label: 'Coral', c: '#C9472B', d: '#F2967F' },
  ambar: { label: 'Ámbar', c: '#A5650F', d: '#F2B45C' },
  rosa: { label: 'Rosa', c: '#B83266', d: '#F08DB4' },
  grafito: { label: 'Grafito', c: '#3F4A54', d: '#B8C4CE' },
};
export function applyTheme() {
  const t = S.prefs.theme || 'system';
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  const r = document.documentElement;
  r.dataset.theme = dark ? 'dark' : 'light';
  r.style.fontSize = ({ s: '15px', m: '16px', l: '17.5px' })[S.prefs.font || 'm'];
  const a = ACCENTS[S.prefs.accent] || null;
  for (const k of ['--brand', '--me', '--brand-d']) r.style.removeProperty(k);
  r.dataset.accent = a ? S.prefs.accent : 'petroleo';
  if (a && S.prefs.accent !== 'petroleo') {
    r.style.setProperty('--brand', a.c);
    r.style.setProperty('--brand-d', a.d);
    r.style.setProperty('--me', dark ? `linear-gradient(135deg,color-mix(in srgb,${a.c} 80%,#000),${a.c})` : a.c);
  }
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0F1316' : '#F5F1EA');
  if (r.classList.contains('native')) import('../services/native.js').then(n => n.nativeTheme(dark));
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
