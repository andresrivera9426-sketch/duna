// Tipo de documento (icono, color, etiqueta) y conteo rápido de páginas de un PDF, sin librerías.
const TYPES = [
  [/pdf/i, 'PDF', '#C2361F'], [/msword|wordprocessingml|opendocument\.text|rtf|\.(docx?|odt|rtf)$/i, 'Word', '#2B6CB0'],
  [/spreadsheetml|ms-excel|opendocument\.spreadsheet|csv|\.(xlsx?|ods|csv)$/i, 'Excel', '#1E7B45'], [/presentationml|ms-powerpoint|opendocument\.presentation|\.(pptx?|odp)$/i, 'PowerPoint', '#C55A11'],
  [/zip|rar|7z|x-tar|gzip|\.(zip|rar|7z|tar|gz)$/i, 'Comprimido', '#6B737B'], [/android\.package|\.apk$/i, 'App Android', '#2F855A'],
  [/^audio\//i, 'Audio', '#B7791F'], [/^video\//i, 'Video', '#0E7C73'], [/^image\//i, 'Imagen', '#0E7C73'], [/^text\/|json|xml|\.(txt|md|json|log|xml|html?)$/i, 'Texto', '#4C545C'],
];
export function docType(mime = '', name = '') {
  const ext = ((name || '').includes('.') ? name.split('.').pop() : '').slice(0, 4).toUpperCase();
  for (const [re, label, color] of TYPES) if (re.test(mime || '') || re.test(name || '')) return { label, color, ext: ext || label.slice(0, 4).toUpperCase() };
  return { label: 'Archivo', color: '#4C545C', ext: ext || 'DOC' };
}
const EXT = { 'application/pdf': 'pdf', 'text/plain': 'txt', 'text/csv': 'csv', 'application/zip': 'zip', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx', 'application/msword': 'doc', 'application/vnd.ms-excel': 'xls' };
/** Nombre seguro para guardar: conserva el nombre real y le pone la extensión correcta si le falta */
export function fileName(name, mime) {
  let n = String(name || 'documento').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').trim().slice(0, 140) || 'documento';
  const e = EXT[(mime || '').split(';')[0]] || (mime || '').split('/')[1]?.replace('jpeg', 'jpg').replace(/[^a-z0-9]/g, '').slice(0, 5);
  if (!/\.[a-z0-9]{1,5}$/i.test(n) && e) n += '.' + e;
  return n;
}
export async function pdfPages(blob) { // mejor esfuerzo (sin pdf.js): cuenta los objetos /Type /Page
  const t = new TextDecoder('latin1').decode(await blob.slice(0, 4_000_000).arrayBuffer());
  const n = (t.match(/\/Type\s*\/Page(?![s\w])/g) || []).length; if (n) return n;
  const c = [...t.matchAll(/\/Count\s+(\d+)/g)].map(x => +x[1]); return c.length ? Math.max(...c) : null;
}
export const HOW = { documento: 'desde Documentos', galeria: 'desde la galería', camara: 'desde la cámara', audio: 'desde Audio', 'otra-app': 'compartido desde otra app', portapapeles: 'pegado', ia: 'creado con IA DUNA' };
