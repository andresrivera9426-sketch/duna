# DUNA · arquitectura (v3 + super-app 1.0.8)

```
src/
  app/        main.js (arranque, shell, tiempo real, rutas) · sections.js (registro de pestañas y módulos)
  services/   sb.js (Supabase) · state.js (estado y datos) · crypto.js (E2E) · media.js · native.js (Capacitor)
  shared/     ui.js · people.js (avatares, ticks) · theme.js · reader.js (visor integrado) · stickers.js · gifs.js
              kit.js (utilidades de Descubrir) · share.js (compartir en un chat) · player.js (radio/audio persistente)
  features/
    auth/      auth.js · account.js
    chats/     chat.js · composer.js · bubbles.js · info.js · newchat.js · extras.js
    calls/     calls.js
    ia/        ia-lite.js (siempre cargado: fila fijada, @IA) · ia.js (todo lo demás, bajo demanda)
    discover/  stories.js (estados) · communities.js
    moments/   moments.js (muro social de 24 h sobre los estados)
    news/      news.js (noticias: categorías, búsqueda, guardadas, compartir, resumen IA)
    videos/    videos.js (feeds de canales públicos, reproductor integrado, ver después)
    radio/     radio.js (Radio Browser, favoritas) → shared/player.js (mini reproductor persistente)
    miniapps/  registry.js (registerMiniApp) · apps/ clima, divisas, calc, qr, notas, festivos, saber, sismos, unidades
    games/     games.js (registerGame, récords, compartir) · g2048, snake, memoria, triqui
    settings/  settings.js
```

- **Carga diferida:** `tools/build.mjs` usa code splitting de esbuild. `app.js` + los trozos que arrancan se
  precargan (`modulepreload`); llamadas, IA, ajustes, comunidades, estados, visor, nativo y la conversación
  se descargan al usarse (la conversación se precarga en reposo). `node tools/size-report.mjs` muestra el peso.
- **Super-app:** `registerNav({...})` añade pestañas; `registerModule({ id, label, icon, order, render })` añade
  secciones dentro de *Descubrir* (noticias, videos, radio, juegos, mini-apps) sin tocar el shell.
- **Todo dentro de la app:** `shared/reader.js` intercepta los enlaces externos y los abre en el lector
  (páginas vía la función `ia` modo `read`), reproductor de video/audio, visor de imagen o mapa.
  Nuevos tipos de contenido: `registerViewer(kind, fn)` y `openContent({ kind, ... })`.
- **Pruebas:** `tests/send-stays-open.mjs` (regresión del envío), `tests/ui-v3.mjs`, `tests/ia-e2e.mjs`,
  `tests/ia-api2.mjs` (IA real), `tests/perf.mjs` (rendimiento), `tests/shots.mjs` (capturas).

## Super-app (1.0.8)
- **Descubrir** = Momentos · Estados · Noticias · Videos · Radio · Mini apps · Juegos · Comunidades · DUNA Pay (próximamente, sin dinero real).
  Cada módulo es un trozo propio (`import()` en `app/main.js`); su CSS vive en `web/discover.css`, que se pide solo al abrir Descubrir.
- **Servidor:** `supabase/functions/descubrir` lee RSS públicos (noticias) y feeds de canales (YouTube/Vimeo), los normaliza y los guarda en
  memoria 10 min. Límite por persona en `public.rl_take()` (también lo usa el lector `ia` modo `read`: 20/min, 300/día).
- **Mini apps:** `registerMiniApp({ id, name, desc, emoji, color, load })` y el módulo exporta `mount(ctx)`; se abre en una capa del visor
  (`openContent({ kind: 'app', mount })`). Juegos igual con `registerGame`.
- **Datos en el teléfono, no en Supabase:** noticias guardadas, ver después, emisoras favoritas, notas/recordatorios, récords, ciudades del clima.
- **Android:** `MediaService` (servicio en primer plano `mediaPlayback`) mantiene la radio sonando con la app en segundo plano;
  recordatorios con `@capacitor/local-notifications`.

## Actualizaciones automáticas de la APK (desde 1.0.9)

La APK 1.0.9 (versionCode 10) es la última que hay que instalar a mano para cambios **web** (UI, funciones, diseño, textos, IA, módulos). El código web viaja como un zip servido gratis por GitHub Pages y la app lo instala sola.

**Cómo funciona**
- Plugin `@capgo/capacitor-updater` (MPL-2.0) en **modo manual, sin nube**: `autoUpdate:false`, `updateUrl/statsUrl/channelUrl:""` (no habla con servidores de Capgo ni envía estadísticas), `httpsOnly`, `appReadyTimeout:12000`.
- `docs/ota/manifest.json` → `{ version, url, checksum (SHA-256 del zip), size, minNative, apk }` y `docs/ota/duna-<versión>.zip` (se guardan los 2 últimos).
- `src/services/ota.js` (solo se descarga en la app nativa; la web no cambia de peso):
  1. Al pintar la primera pantalla llama `notifyAppReady()`. Si un bundle nuevo no lo hace (falla al arrancar), el plugin vuelve solo al bundle anterior que funcionaba; la app marca esa versión como descartada y no la reintenta.
  2. Al abrir la app (4 s después) y al volver a primer plano (máx. cada 15 min) lee el manifiesto; si hay versión más nueva la descarga y el plugin verifica el SHA-256 (si no coincide, la descarta).
  3. La aplica al **siguiente arranque en frío** (bajo la pantalla de inicio) o al **volver a primer plano**, nunca con un chat abierto, una llamada en curso/sonando o el mini reproductor activo. Tras aplicar muestra «DUNA se actualizó».
  4. Funciona sin conexión: siempre arranca con la última versión descargada y verificada.
  5. Si `minNative` del manifiesto es mayor que el versionCode instalado, no descarga nada y muestra un aviso discreto «Hay una versión nueva de la app DUNA» con **Descargar** (gestor de descargas de Android; al terminar, la notificación abre el instalador). Solo aparece si `apk.url` está definido.
- Ajustes → al final: `DUNA · build <versión web>` y `App 1.0.9 (10) · código incluido en la APK | actualizada en línea · Buscar actualizaciones`.

**Publicar una actualización web** (un solo comando):
```bash
bash tools/publish.sh "mensaje"   # build + zip + manifiesto + commit + push → Pages en ~1 min
```
`node tools/build.mjs` genera siempre el zip y el manifiesto (`DUNA_NO_OTA=1` para omitirlo). Comprobar: https://andresrivera9426-sketch.github.io/duna/ota/manifest.json

**Cuándo SÍ hace falta una APK nueva** (subir `versionCode`, `bash tools/android.sh`, firmar con la misma clave):
- plugins de Capacitor nuevos o actualizados, código Java/Kotlin (`android/`), permisos o `AndroidManifest.xml`, iconos/splash nativos, `capacitor.config.json`, Firebase/FCM nativo, cambio de versión de Android objetivo.
- Si el código web nuevo depende de eso: en `tools/ota.config.json` subir `minNative` al nuevo versionCode y poner `apk.url` (enlace de descarga directa de la APK); las APK viejas no descargan ese bundle y muestran el aviso.

**Compilar la APK**: `bash tools/android.sh` (compila la web, copia a Android sin `docs/ota` y genera `app-release.apk` firmada con `signing.properties`, que nunca va al repo).

**Pruebas en emulador**: `tests/android-ota.mjs` (estado/ajustes/buscar/frio/segundo), `tests/android-perf.mjs` (arranque en frío), `tests/android-login.mjs` (cuenta de prueba). Para probar el rollback: `DUNA_OTA_BROKEN=1 DUNA_OTA_VERSION=<AAAAMMDDHHMM> node tools/ota.mjs` empaqueta un zip que falla al arrancar (la web publicada no cambia); después publica una versión buena.

## Multimedia y redactor (1.1.0, por actualización web)
- **Visor integrado** `src/shared/mediaviewer.js`: módulo aparte que solo se descarga al abrir una foto o video (no pesa en el arranque). Desliza entre las fotos y videos del chat, zoom con pellizco/doble toque, arrastrar hacia abajo cierra, controles propios de video (reproducir, barra, velocidad 1/1.5/2/0.5x, silencio, girar), descargar y reenviar. Atrás cierra el visor y no el chat (web: entrada de historial; app: `onBack` → Escape). También lo usa Momentos.
- **Burbujas**: miniatura difuminada (24 px dentro del mensaje) al instante → vista previa de 480 px (`media.pv`, WebP ~10-15 KB, cifrada en chats E2E) cuando la burbuja se acerca a la pantalla. La foto completa solo se baja en el visor. Los videos nunca se descargan para pintar la burbuja; ▶ reproduce dentro de la burbuja (con progreso de descarga en chats cifrados).
- **Caché local**: Cache Storage `duna-media-v1` (web y app), por ruta, máx. 600 archivos. Quien sube ya deja su archivo en caché. URLs firmadas pedidas en lote.
- **Subidas**: la burbuja aparece al instante y la subida sigue en segundo plano (XHR directo a Storage, 2 a la vez) con anillo de progreso, cancelar (X) y reintentar. Fotos: WebP 1600 px (HD 2560). Video: no se recomprime en el teléfono (necesitaría una librería pesada o re-codificar en tiempo real); límite 16 MB y aviso desde 8 MB.
- **Redactor**: [+] [texto con emoji dentro, crece hasta 40 % de la pantalla] [micrófono ↔ enviar]. El + abre la hoja Compartir (Fotos y videos, Cámara, Documento, Audio, Ubicación, Contacto, Encuesta, Programar, IA DUNA). IA DUNA: botón ✦ del encabezado (sugerir, mejorar mi mensaje, @IA, resumir) y "Preguntar a IA DUNA" al mantener presionado un mensaje. Buscar quedó en ⋮.
- Pruebas: `tests/viewer.mjs`, `tests/media-perf.mjs`, `tests/shots-v110.mjs`.

## DUNA Clima (extensión, rama `clima-extension`)
- La mini app **Clima** (`src/features/miniapps/apps/clima.js`) importa la extensión publicada en otro repo: `andresrivera9426-sketch/duna-clima` (https://andresrivera9426-sketch.github.io/duna-clima/clima-app.js, `export mount(contenedor, host)`). Se baja solo al abrirla y se actualiza publicando ese repo, sin APK ni OTA de DUNA. Toma la versión nueva como máximo cada hora.
- Si no hay red o la extensión no carga en 9 s, abre el clima básico incluido (`clima-lite.js`, el anterior).
- **Host de DUNA**: `ia(text)` usa `askIA('chat')` con `iaConsent()`; la llave de Gemini sigue solo en la función `ia`. `addReminder` usa `addNote()` de `notas.js`, con notificación local en Android. `share` usa `shareToChat`. `open` abre DistriPostobon dentro de DUNA, con un visor `app` e iframe.
- La web independiente comparte dominio con DUNA web: usa la misma sesión (`duna-auth`) y las mismas Notas (`duna-notas`).
- CSS: `.rd-clima` en `web/discover.css`. Las hojas (consentimiento de IA, compartir) quedan por encima de la capa del clima.
- Prueba: `DUNA_TEST_USER=… DUNA_TEST_PASS=… node tests/clima-extension.mjs http://localhost:8089/`.

## MATI (acompañante, v121)
- Cliente: `src/features/mati/` (mati-lite siempre cargado; mati, avatar y estilos diferidos). Ruta `#/c/mati`.
- Servidor: Edge Function `mati` (chat, checkin y tick), con tablas `mati_*` protegidas por RLS y cron `duna-mati` para los recordatorios.
- Voz: solo `features/ia/voz-control.js` (dueño `'mati'`). Detalle en `/workspace/duna-notes/mati/MATI.md`.
- v122 «en vivo»: `features/mati/llamada.js` (llamada manos libres, motores web/vad, barge-in, streaming SSE); Edge `mati` con `tools.ts` (clima, noticias, Wikipedia, moneda, hora con fuentes) y tabla `mati_topics` (temas con seguimiento, RLS).
