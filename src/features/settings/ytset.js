// Ajustes › YouTube Premium: la persona declara que tiene Premium y DUNA le facilita verlo SIN anuncios por las vías legítimas:
// abrir en la app oficial de YouTube (teléfono) o usar el reproductor de youtube.com con su sesión del navegador (web).
// DUNA no puede iniciar sesión en tu cuenta de Google dentro de la app (Google lo bloquea en WebViews), no ve tus cookies y no sabe si eres Premium.
import { h, sheet, icon } from '../../shared/ui.js';
import { ytPrefs, setYt, ytMode, isNativeApp, adsLabel } from '../../shared/ytpremium.js';

export function ytSheet() {
  const nat = isNativeApp();
  const sw = (k, label, id) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', id, checked: !!ytPrefs()[k], onchange: e => { setYt({ [k]: e.target.checked }); refresh(); } }), h('span', null, label));
  const status = h('p', { class: 'fine', id: 'yt-status' });
  const opts = h('div', { class: 'yt-opts', id: 'yt-opts' },
    sw('app', nat ? 'Abrir los videos en la app de YouTube (sin anuncios)' : 'Abrir los videos en YouTube (app o pestaña con tu sesión)', 'yt-app'),
    h('p', { class: 'fine' }, nat
      ? 'En el teléfono, DUNA te muestra el video con un botón «Ver en la app de YouTube». Se abre en la app oficial, donde tu Premium quita los anuncios, y continúa por el minuto en que ibas si ya lo veías en DUNA. Si no tienes la app instalada se abre en el navegador.'
      : 'En tu navegador, el botón abre YouTube en otra pestaña (o en la app de YouTube si estás en un teléfono), donde tu Premium quita los anuncios.'),
    nat ? null : sw('web', 'Usar el reproductor de youtube.com con mi sesión (en lugar de youtube-nocookie.com)', 'yt-web'),
    nat ? null : h('p', { class: 'fine' }, 'Solo funciona si en este mismo navegador ya iniciaste sesión en youtube.com con tu cuenta Premium y permites las cookies de youtube.com. En Safari/iPhone y en la app de DUNA no comparten sesión, por eso allí se usa la opción de arriba.'),
    h('button', { class: 'btn ghost', id: 'yt-signin', type: 'button', onclick: () => window.open('https://www.youtube.com/premium', nat ? '_system' : '_blank', 'noopener') }, icon('external', 16), nat ? ' Abrir YouTube para revisar mi sesión Premium' : ' Iniciar sesión en YouTube / ver mi Premium'));
  const refresh = () => {
    const p = ytPrefs(); opts.hidden = !p.premium;
    status.textContent = p.premium ? 'Así se verá: ' + adsLabel() + (ytMode() === 'normal' ? '' : '.') : 'Etiqueta actual: ' + adsLabel() + '.';
  };
  const s = sheet('YouTube Premium', h('div', { class: 'form yt-set' },
    h('p', { class: 'fine' }, 'Si pagas YouTube Premium, DUNA te ayuda a ver los videos de YouTube (películas gratis, Descubrir, TV, chats) sin anuncios, usando solo las vías que YouTube permite. DUNA no bloquea ni oculta anuncios.'),
    sw('premium', 'Tengo YouTube Premium', 'yt-premium'),
    opts, status,
    h('h4', null, 'ℹ️ Qué cambia y qué no'),
    h('ul', { class: 'fine yt-notes' },
      h('li', null, 'DUNA no puede comprobar si tienes Premium: lo declaras tú aquí. Esto queda solo en tu teléfono, no en nuestro servidor.'),
      h('li', null, 'No se inicia sesión de Google dentro de DUNA: Google no lo permite en las ventanas integradas de las apps. DUNA nunca ve tu contraseña, tus cookies ni tu sesión.'),
      h('li', null, 'Dentro del reproductor integrado de DUNA el video sigue pudiendo traer anuncios (ese reproductor no tiene tu sesión). Por eso la etiqueta «Sin anuncios» aparece solo donde de verdad aplica.'),
      h('li', null, nat ? 'No cambia ninguna cookie en DUNA.' : 'Privacidad: al usar www.youtube.com, YouTube guarda cookies en este navegador y puede asociar lo que ves a tu cuenta (como cuando lo ves en youtube.com). Con youtube-nocookie.com no guarda cookies al abrir el video. Apaga la opción si prefieres no usarlas.'))));
  refresh();
  return s;
}
