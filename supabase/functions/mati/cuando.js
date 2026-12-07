// MATI · lector determinista de fechas y horas en español de Colombia (respaldo del modelo para recordatorios).
// cuando('recuérdame mañana a las 7 de la noche', ahora) → Date | null. Hora de Colombia (UTC−5, sin horario de verano).
const NUM = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30, cuarenta: 40, media: 0.5 };
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const OFF = 5 * 3600e3;
const local = d => new Date(d.getTime() - OFF); // campos UTC = hora de Colombia
const fromLocal = (y, mo, da, h, mi) => new Date(Date.UTC(y, mo, da, h, mi) + OFF);
export function cuando(text, now = new Date()) {
  const t = ' ' + String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!,;]/g, ' ').replace(/\s+/g, ' ') + ' ';
  // relativo: en 10 minutos, en media hora, en 2 horas, en una hora y media
  let m = t.match(/\ben (\d+|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte|treinta|cuarenta|media) ?(minutos?|mins?|horas?|hr?s?)\b( y media)?/);
  if (m) { const n = NUM[m[1]] ?? +m[1]; const min = /^h/.test(m[2]) ? n * 60 + (m[3] ? 30 : 0) : n; if (min > 0) return new Date(now.getTime() + min * 60000); }
  const L = local(now); let y = L.getUTCFullYear(), mo = L.getUTCMonth(), da = L.getUTCDate(); let dayGiven = false;
  if (/\bpasado manana\b/.test(t)) { const d = new Date(Date.UTC(y, mo, da + 2)); y = d.getUTCFullYear(); mo = d.getUTCMonth(); da = d.getUTCDate(); dayGiven = true; }
  else if (/(^|[^a-z])(?<!(la|de la|en la|por la|esta) )manana\b/.test(t.replace(/(de|en|por|esta) la manana/g, ' ')) && !/^\s*manana\s*$/.test('')) {
    const tt = t.replace(/(de|en|por|esta) la manana/g, ' '); if (/\bmanana\b/.test(tt)) { const d = new Date(Date.UTC(y, mo, da + 1)); y = d.getUTCFullYear(); mo = d.getUTCMonth(); da = d.getUTCDate(); dayGiven = true; }
  }
  if (!dayGiven) {
    // fecha: el 24 de diciembre / el 5
    const f = t.match(/\bel (\d{1,2})(?: de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre))?\b(?! ?(minutos|horas|am|pm|de la))/);
    // día de la semana: el último mencionado («la entrevista del viernes… del jueves» → jueves)
    const ws = [...t.matchAll(/\b(lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/g)];
    if (ws.length) { const w = DIAS.indexOf(ws[ws.length - 1][1]); let add = (w - L.getUTCDay() + 7) % 7; if (add === 0) add = 7; const d = new Date(Date.UTC(y, mo, da + add)); y = d.getUTCFullYear(); mo = d.getUTCMonth(); da = d.getUTCDate(); dayGiven = true; }
    else if (f) { const nm = f[2] ? MESES.indexOf(f[2]) : mo; let d = new Date(Date.UTC(y, nm, +f[1])); if (d < new Date(Date.UTC(y, mo, da))) d = f[2] ? new Date(Date.UTC(y + 1, nm, +f[1])) : new Date(Date.UTC(y, mo + 1, +f[1])); y = d.getUTCFullYear(); mo = d.getUTCMonth(); da = d.getUTCDate(); dayGiven = true; }
    else if (/\bhoy\b|\besta (noche|tarde)\b/.test(t)) dayGiven = true;
  }
  // hora
  let h = null, mi = 0;
  const hm = t.match(/\ba (?:las|la) (\d{1,2})(?:[:.](\d{2})| y (media|cuarto))? ?(a ?\.? ?m\.?|p ?\.? ?m\.?|de la (manana|tarde|noche|madrugada))?/);
  if (hm) { h = +hm[1]; mi = hm[2] ? +hm[2] : hm[3] === 'media' ? 30 : hm[3] === 'cuarto' ? 15 : 0; const suf = hm[4] || '';
    if (/p ?\.? ?m|tarde|noche/.test(suf) && h < 12) h += 12; else if (/a ?\.? ?m|manana|madrugada/.test(suf)) { if (h === 12) h = 0; }
    else if (/\besta noche\b|\bde noche\b|\bpor la noche\b/.test(t) && h < 12) h += 12;
    else if (/\besta tarde\b|\bpor la tarde\b/.test(t) && h < 12) h += 12;
    else if (h >= 1 && h <= 6) h += 12; }
  else if (/\bal mediodia\b|\ba mediodia\b/.test(t)) h = 12;
  else if (/\besta noche\b/.test(t)) h = 20;
  if (h === null && !dayGiven) return null;
  if (h === null) h = 8;
  if (h > 23 || mi > 59) return null;
  let at = fromLocal(y, mo, da, h, mi);
  if (!dayGiven && at <= now) { // solo hora y ya pasó: si era ambigua de mañana, puede ser de la tarde; si no, mañana
    if (hm && !hm[4] && h < 12 && fromLocal(y, mo, da, h + 12, mi) > now) at = fromLocal(y, mo, da, h + 12, mi); else at = new Date(at.getTime() + 864e5);
  }
  return at;
}
