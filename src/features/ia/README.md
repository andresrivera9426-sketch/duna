# IA de DUNA · núcleo reutilizable (IA DUNA y MATI)

Dos módulos para cualquier asistente de DUNA. MATI debe usar estos dos y no crear reproductores ni llamadas propias.

## `voz-control.js`: el único canal de voz

```js
import { decir, stop, motor, ahora, onState, interrumpirAlEscribir, vozPref, setVoz } from './voz-control.js';
await decir('Hola, ¿cómo vas?', { dueño: 'mati', boton, cola: false, prioridad: 'normal', audio: null, onEnd });
```

- **Una sola voz a la vez.** `decir()` corta lo que esté sonando. Con `{ cola: true }` lo agrega al final, para leer frase por frase.
  - `prioridad: 'baja'` (saludos) no suena si ya hay algo sonando.
  - Tocar el mismo `boton` mientras suena lo detiene.
  - El mismo texto pedido otra vez mientras suena no se repite.
- **Misma voz siempre.** Usa la voz elegida (`vozPref()`: mujer u hombre), con el tono y la velocidad de `VOCES`.
  - El motor (`motor()`: `'neural'` o `'telefono'`) queda fijo para toda la sesión.
  - Si la voz natural falla una vez, el resto de la sesión se usa la del teléfono, para no cambiar de voz entre respuestas.
  - `usarTelefono()` y `reiniciarMotor()` cambian el motor a mano.
  - `audio: {m, d}` reproduce un audio que ya llegó con la respuesta, sin una segunda llamada.
- **Se calla sola** al grabar (`duna:rec`), al reproducir media (`duna:media`) y al ir a segundo plano.
  - Usa el foco de audio (`src/shared/audiofocus.js`): una nota de voz o la radio callan la voz, y la voz pausa la radio.
  - Al salir del chat de IA DUNA (solo si `dueño === 'ia'`). Para MATI, llamar `stop()` al salir de su pantalla.
  - `interrumpirAlEscribir(textarea)` calla la voz cuando la persona escribe.
  - Nunca vuelve a sonar sola al regresar a la app.
- **Diagnóstico:** `ahora()` devuelve `{ hablando, texto, dueño, motor, cola }`. `window.__duna.voz.registro()` muestra el registro.
- `voz.js` queda solo como compatibilidad (reexporta todo).

## `conversacion.js`: el hilo de la conversación

```js
import * as C from './conversacion.js';
const ctx = await C.contexto('mati', historial, { perfil: 'mati' }); // antes de añadir el turno nuevo
const r = await C.turno('mati', { text }, () => askIA('chat', { text, ...ctx.body }));
if (r) { if (r.heard) miTurno.heard = r.heard; await ctx.commit(r); }
```

- **Historial:** es un arreglo `{ r: 'me'|'ia', t, img?, voice?, heard?, err? }` que guarda quien lo usa. IA DUNA lo guarda en IndexedDB, solo en el teléfono.
- **`contexto()`** arma `{ history, summary, memory, recap?, learn? }`:
  - `history` es la ventana reciente (`VENTANA` = 12 turnos, máximo 9000 caracteres). Siempre empieza en un mensaje de la persona.
  - `summary` es el resumen rodante de lo anterior.
  - `memory` son hasta 15 datos de la persona.
  - `recap` y `learn` solo van cuando toca actualizar el resumen o la memoria. El servidor lo hace en paralelo y sin gastar otra consulta.
- **`commit(r)`** guarda el `r.recap` nuevo, que trae `{ summary, memory }`.
- **`turno()`** permite una sola petición en curso por conversación:
  - Si llega el mismo contenido mientras hay una en curso, devuelve la misma promesa.
  - Si llega otro contenido, espera a que la anterior termine.
  - El mismo texto repetido en menos de 3 s devuelve `null`.
- **Utilidades:** `memoria(perfil)`, `olvidar(id, perfil)`, `olvidarHilo(id)`, `olvidarMemoria(perfil)`, `ventana(hist)` y `turnosLimpios(hist)`.

## Servidor (`supabase/functions/ia`, modo `chat`)

Recibe `history`, `summary`, `memory`, `recap`, `learn`, `voz`, `audio` y `tts` (`'mujer'|'hombre'`, solo con `voz`).

Devuelve `{ text, sources, image, left, heard?, recap?, audio? }`:
- `heard` es la transcripción de la nota de voz, para que el hilo la recuerde.
- `audio` es la voz natural de la respuesta, que viaja en la misma petición.

**Reglas fijas de continuidad (`HILO`):**
- No vuelve a saludar.
- Interpreta las respuestas cortas con el contexto.
- Hace una sola pregunta si algo no está claro.
- Responde una sola vez.

Para MATI se puede agregar otra persona en el servidor, por ejemplo `b.perfil === 'mati'`, con el mismo modo `chat`.
