// Mover todo a una sala nueva (código aleatorio de 8 caracteres): marcador, logos, listas y tanda.
// Sirve si el código actual es corto o si alguien ajeno lo conoce (OWASP A07). La sala nueva aplica los datos
// al conectar (src/panel/sincronizacion.ts, "mudanza"); el link de OBS hay que cambiarlo a mano.
import { panel } from './contexto.svelte';
import { confirmar } from './confirmacion.svelte';

export async function moverSala(): Promise<void> {
  const c = panel(); if (!c) return;
  if (!await confirmar('¿Mover todo a una sala nueva?\n\nSe copian marcador, logos, listas y tanda a un código nuevo y seguro. Después pega en OBS el link nuevo del overlay (Sistema → Sala y links) y abre el panel con el link nuevo en tus otros equipos.', { si: 'Mover' })) return;
  const r = randomRoom();
  try { sessionStorage.setItem('pva2_mudanza', JSON.stringify({ a: r, datos: c.respaldoDatos() })); }
  catch { c.toast('No hay espacio para copiar los datos: descarga un respaldo y restáuralo en la sala nueva'); return; }
  Almacen.guardar('room', r); sessionStorage.setItem('pva2_salaelegida', r);   // (con la nube: esta pasa a ser la sala del usuario)
  const q = new URLSearchParams(location.search); q.set('sala', r); location.search = '?' + q.toString();
}
