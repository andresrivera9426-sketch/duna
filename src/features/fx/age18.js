// Confirmación de edad (+18), una sola vez. Es una declaración de la persona: DUNA no puede verificar la edad.
import { confirmDialog } from '../../shared/ui.js';
import { fxPrefs, setFx } from './prefs.js';
/** true si ya está confirmado (o se confirma ahora) y deja «Mostrar stickers +18» activado. */
export async function ask18() {
  if (fxPrefs().age18) { if (!fxPrefs().show18) setFx({ show18: true }); return true; }
  const ok = await confirmDialog('Stickers +18: humor adulto estilo meme (alcohol, cigarro, groserías suaves y picardía; sin desnudez). Solo para mayores de 18 años. ¿Confirmas que tienes 18 años o más?', 'Sí, soy mayor de 18');
  if (ok) setFx({ age18: true, show18: true });
  return !!ok;
}
