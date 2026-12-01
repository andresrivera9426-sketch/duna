// DUNA Pay: accesos directos a las apps de pagos de Colombia y un registro manual "pedí / pagué / recibí".
// DUNA no mueve, guarda ni procesa dinero: no hay pasarela ni custodia. El registro vive solo en este teléfono.
import { h, icon, toast, confirmDialog } from '../../../shared/ui.js';
import { local } from '../../../shared/kit.js';
// Paquetes verificados en Google Play (Colombia) el 30-nov-2026
export const PAY_APPS = [
  { id: 'nequi', name: 'Nequi', pkg: 'com.nequi.MobileApp', color: '#E6007E', ini: 'N' },
  { id: 'daviplata', name: 'DaviPlata', pkg: 'com.davivienda.daviplataapp', color: '#ED1C24', ini: 'D' },
  { id: 'bancolombia', name: 'Mi Bancolombia', pkg: 'co.com.bancolombia.personas.superapp', color: '#FDDA24', ink: '#1C2126', ini: 'B' },
  { id: 'davivienda', name: 'Davivienda', pkg: 'com.davivienda.daviviendaapp', color: '#C8102E', ini: 'Dv' },
  { id: 'bbva', name: 'BBVA', pkg: 'co.com.bbva.mb', color: '#004481', ini: 'BB' },
  { id: 'bogota', name: 'Banco de Bogotá', pkg: 'com.bancodebogota.bancamovil', color: '#00338D', ini: 'BdB' },
  { id: 'nu', name: 'Nu', pkg: 'com.nu.production', color: '#820AD1', ini: 'Nu' },
  { id: 'lulo', name: 'Lulo', pkg: 'co.com.lulobank.production', color: '#00C389', ink: '#1C2126', ini: 'L' },
  { id: 'mercadopago', name: 'Mercado Pago', pkg: 'com.mercadopago.wallet', color: '#00B1EA', ini: 'MP' },
];
const KINDS = { pedi: { l: 'Pedí', d: 'Cobré o pedí plata', e: '🙋' }, pague: { l: 'Pagué', d: 'Salió de mi cuenta', e: '📤' }, recibi: { l: 'Recibí', d: 'Entró a mi cuenta', e: '📥' } };
const cop = n => '$' + Math.round(n || 0).toLocaleString('es-CO');
const log = () => local.get('pay-log', []);
const saveLog = l => local.set('pay-log', l.slice(0, 500));
const ym = d => d.slice(0, 7);

export async function mount(ctx) {
  const nat = document.documentElement.classList.contains('native') ? await import('../../../services/native.js') : null;
  const openExternalApp = pkg => nat ? nat.openExternalApp(pkg) : (window.open('https://play.google.com/store/apps/details?id=' + encodeURIComponent(pkg), '_blank', 'noopener'), Promise.resolve('store'));
  const installedApps = pkgs => nat ? nat.installedApps(pkgs) : Promise.resolve(null);
  const inst = await installedApps(PAY_APPS.map(a => a.pkg));
  const apps = h('div', { class: 'pay-apps', role: 'list' }, PAY_APPS.map(a => h('button', { class: 'pay-app', role: 'listitem', dataset: { pkg: a.pkg },
    onclick: async () => { const r = await openExternalApp(a.pkg); if (r === 'store') toast(`Abriendo ${a.name} en Play Store`); } },
    h('span', { class: 'pay-ic', style: { background: a.color, color: a.ink || '#fff' } }, a.ini), h('b', null, a.name),
    h('small', null, inst ? (inst.includes(a.pkg) ? 'Abrir app' : 'Instalar') : 'Abrir'))));
  const list = h('div', { class: 'pay-list', id: 'pay-list' }), sum = h('div', { class: 'pay-sum', id: 'pay-sum' });
  let filter = 'todo';
  const chips = h('div', { class: 'chips' }, [['todo', 'Todo'], ...Object.entries(KINDS).map(([k, v]) => [k, v.l]), ['pend', 'Pendientes']].map(([k, l]) => h('button', { class: 'chip' + (k === filter ? ' on' : ''), dataset: { f: k }, onclick: e => { filter = k; chips.querySelectorAll('.chip').forEach(b => b.classList.toggle('on', b === e.currentTarget)); draw(); } }, l)));
  const draw = () => {
    const all = log(), mes = new Date().toISOString().slice(0, 7);
    const m = all.filter(x => ym(x.at) === mes);
    const t = k => m.filter(x => x.k === k).reduce((s, x) => s + x.amount, 0);
    sum.innerHTML = '';
    sum.append(h('div', null, h('small', null, 'Pagué este mes'), h('b', null, cop(t('pague')))), h('div', null, h('small', null, 'Recibí este mes'), h('b', null, cop(t('recibi')))),
      h('div', null, h('small', null, 'Me deben (pedí, sin recibir)'), h('b', null, cop(all.filter(x => x.k === 'pedi' && !x.done).reduce((s, x) => s + x.amount, 0)))));
    const rows = all.filter(x => filter === 'todo' || (filter === 'pend' ? x.k === 'pedi' && !x.done : x.k === filter));
    list.innerHTML = '';
    if (!rows.length) return list.append(h('p', { class: 'muted center' }, all.length ? 'Nada con ese filtro.' : 'Aún no hay movimientos. Anota aquí lo que pides, pagas o recibes en tus apps.'));
    for (const x of rows) list.append(h('div', { class: 'pay-row k-' + x.k + (x.done ? ' done' : ''), dataset: { id: x.id } },
      h('span', { class: 'pay-k' }, KINDS[x.k].e),
      h('div', { class: 'grow' }, h('b', null, `${KINDS[x.k].l} · ${x.who || 'Sin nombre'}`), h('small', null, [new Date(x.at).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }), PAY_APPS.find(a => a.id === x.app)?.name, x.note].filter(Boolean).join(' · '))),
      h('div', { class: 'pay-amt' }, h('b', null, (x.k === 'pague' ? '−' : x.k === 'recibi' ? '+' : '') + cop(x.amount)),
        x.k === 'pedi' ? h('button', { class: 'linkish', onclick: () => { const l = log(); const i = l.findIndex(y => y.id === x.id); if (i < 0) return; l[i].done = !l[i].done; if (l[i].done) l.unshift({ id: crypto.randomUUID(), k: 'recibi', who: x.who, amount: x.amount, app: x.app, note: 'De lo que pedí', at: new Date().toISOString() }); saveLog(l); draw(); } }, x.done ? 'Recibido ✓' : 'Marcar recibido') : null,
        h('button', { class: 'linkish muted', 'aria-label': 'Quitar del registro', onclick: async () => { if (await confirmDialog('¿Quitar este movimiento de tu registro?', 'Quitar')) { saveLog(log().filter(y => y.id !== x.id)); draw(); } } }, 'Quitar'))));
  };
  // Formulario
  let k = 'pague';
  const kinds = h('div', { class: 'seg pay-kinds' }, Object.entries(KINDS).map(([id, v]) => h('button', { class: 'chip' + (id === k ? ' on' : ''), dataset: { k: id }, onclick: e => { k = id; kinds.querySelectorAll('.chip').forEach(b => b.classList.toggle('on', b === e.currentTarget)); } }, v.e + ' ' + v.l)));
  const who = h('input', { type: 'text', id: 'pay-who', placeholder: '¿Con quién? (nombre)', maxlength: 60 });
  const amount = h('input', { type: 'text', id: 'pay-amount', inputmode: 'numeric', placeholder: 'Monto en pesos', oninput: e => { const d = e.target.value.replace(/\D/g, ''); e.target.value = d ? (+d).toLocaleString('es-CO') : ''; } });
  const app = h('select', { id: 'pay-app', 'aria-label': 'App usada' }, h('option', { value: '' }, 'App (opcional)'), PAY_APPS.map(a => h('option', { value: a.id }, a.name)), h('option', { value: 'efectivo' }, 'Efectivo'));
  const note = h('input', { type: 'text', id: 'pay-note', placeholder: 'Nota (opcional)', maxlength: 80 });
  const add = h('button', { class: 'btn primary', id: 'pay-add', onclick: () => {
    const n = +amount.value.replace(/\D/g, ''); if (!n) return toast('Escribe el monto');
    const l = log(); l.unshift({ id: crypto.randomUUID(), k, who: who.value.trim(), amount: n, app: app.value || null, note: note.value.trim(), at: new Date().toISOString(), done: false }); saveLog(l);
    amount.value = ''; note.value = ''; who.value = ''; draw(); toast('Anotado');
  } }, icon('plus', 16), ' Anotar');
  ctx.body.append(h('div', { class: 'ap pay' },
    h('div', { class: 'pay-note', role: 'note' }, h('b', null, 'DUNA no mueve tu plata.'), ' Abre tu app de pagos con un toque y lleva aquí tu propio registro. No hay pasarela, cobros ni custodia de dinero.'),
    h('h4', { class: 'sec-t' }, 'Tus apps de pagos'), apps,
    h('h4', { class: 'sec-t' }, 'Registro'), sum,
    h('div', { class: 'fx-form pay-form' }, kinds, who, amount, app, note, add), chips, list,
    h('p', { class: 'fine center' }, 'El registro se guarda solo en este teléfono. Nequi, DaviPlata, Bancolombia y las demás marcas son de sus dueños; DUNA solo abre sus apps oficiales.')));
  draw();
}
