// Foco de audio de DUNA: un solo sonido "hablado" a la vez (voz de IA DUNA/MATI, notas de voz, radio, videos).
// Quien empieza a sonar llama claim(dueño, parar): el dueño anterior se detiene. release(dueño) al terminar.
let cur = null; // { owner, stop }
export function claim(owner, stop) {
  if (cur && cur.owner !== owner) { const prev = cur; cur = null; try { prev.stop?.(owner); } catch {} }
  cur = { owner, stop };
}
export function release(owner) { if (cur?.owner === owner) cur = null; }
export const holder = () => cur?.owner || null;
