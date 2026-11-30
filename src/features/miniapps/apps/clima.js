// Clima = DUNA Clima, extensión de DUNA (repo andresrivera9426-sketch/duna-clima, publicado en GitHub Pages).
// Se descarga solo al abrir la mini app y se actualiza sin APK ni publicar DUNA. Si no hay conexión
// o la extensión falla, se abre el clima básico incluido en DUNA (clima-lite.js).
// DUNA le entrega su «host»: IA DUNA (función ia, modo chat, con el consentimiento de DUNA), Notas y recordatorios, compartir en un chat y visor interno.
import { h, toast } from '../../../shared/ui.js';
export const CLIMA_URL = 'https://andresrivera9426-sketch.github.io/duna-clima/clima-app.js';
let app = null;
export async function mount(ctx) {
  let mod;
  try {
    const v = Math.floor(Date.now() / 36e5); // toma la versión nueva como máximo cada hora
    mod = await Promise.race([import(/* extensión remota */ `${CLIMA_URL}?v=${v}`), new Promise((_, r) => setTimeout(() => r(new Error('tiempo')), 9000))]);
  } catch { const lite = await import('./clima-lite.js'); return lite.mount(ctx); }
  ctx.layer.classList.add('rd-clima');
  app?.destroy?.();
  app = await mod.mount(ctx.body, {
    inDuna: true,
    embedded: true,
    toast: (m) => toast(m, 3200),
    async ia(text) {
      const { iaConsent, askIA } = await import('../../ia/ia.js');
      if (!(await iaConsent())) throw new Error('Para el plan con IA DUNA acepta primero el uso de IA DUNA.');
      return (await askIA('chat', { text })).text || '';
    },
    async addReminder(r) { const { addNote } = await import('./notas.js'); return addNote(r.text, r.at); },
    async share(text) { const { shareToChat } = await import('../../../shared/share.js'); shareToChat(text, { title: 'Compartir el clima' }); },
    async open(url) {
      const { openContent, openLink } = await import('../../../shared/reader.js');
      if (/\/distripostobon\//.test(url)) return openContent({ kind: 'app', title: 'DistriPostobon', sub: 'Pedidos de bebidas', mount: c => c.body.append(h('iframe', { src: url, title: 'DistriPostobon', style: { width: '100%', height: '100%', border: '0', display: 'block' } })) });
      return openLink(url);
    },
  });
}
