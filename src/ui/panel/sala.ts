// Recrear sala: todo pasa a un código nuevo (aleatorio de 8 caracteres): marcador, logos, listas y tanda.
// Sirve si el código actual es corto o si alguien ajeno lo conoce (OWASP A07). La sala nueva aplica los datos
// al conectar (src/panel/sincronizacion.ts, "mudanza"); el link de OBS hay que cambiarlo a mano.
import { panel } from './contexto.svelte';
import { confirmar } from './confirmacion.svelte';

export async function moverSala(): Promise<void> {
  const c = panel(); if (!c) return;
  if (!await confirmar('¿Recrear la sala con un código nuevo?\n\nSe llevan marcador, logos, listas y tanda al código nuevo y seguro; el anterior deja de usarse. Después pega en OBS el link nuevo del overlay (Sistema → Sala y links).', { si: 'Recrear' })) return;
  const r = randomRoom();
  try { sessionStorage.setItem('pva2_mudanza', JSON.stringify({ a: r, datos: c.respaldoDatos() })); }
  catch { c.toast('No hay espacio para copiar los datos: descarga un respaldo y restáuralo en la sala nueva'); return; }
  c.cambiarSala(r);
}
