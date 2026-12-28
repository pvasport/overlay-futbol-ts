import { panel } from './contexto.svelte';
// Servidores: públicos, privado (EMQX) o ambos. Se elige en Sistema → Conexión con OBS y se guarda en este navegador
// y, con la cuenta iniciada, en la cuenta (todos sus equipos)
// (src/comun/constantes.ts lo lee al cargar: RED, CREDENCIALES_PRIVADO). El link de OBS lleva solo la red (Sala y links).
export interface Credencial { u: string; p: string }
export const credencialesPanel = (): Credencial | null => Almacen.credencial('priv_panel');
/** Guarda la elección y recarga el panel sin ?red= en la dirección (manda lo guardado). */
export async function aplicarRed(red: Red, panelCred: Credencial | null): Promise<void> {
  Almacen.guardar('red', red);   // (sin acceso: queda como estaba)
  if (panelCred && panelCred.u) Almacen.guardar('priv_panel', panelCred); else Almacen.borrar('priv_panel');
  Almacen.borrar('priv_obs');   // (OBS ya no lleva clave en el link: usa OBS_LECTOR)
  // con la cuenta iniciada, también en la nube: los otros equipos de la cuenta quedan con lo mismo (y se reconectan)
  const c = panel(); if (c) await Promise.race([c.ajustesGuardar({ red, panel: panelCred && panelCred.u ? panelCred : null, obs: null }), new Promise(r => setTimeout(r, 6000))]);
  const q = new URLSearchParams(location.search); q.delete('red');
  location.href = location.pathname + '?' + q.toString();
}
