// Fotos de los jugadores para la formación en estadio 3D. Se guardan con las imágenes del panel (L), por equipo y nombre:
// sirven en todos los partidos de ese equipo. Encuadre (acercamiento, alto, sin fondo) en la misma clave + '#'.
import { panel } from './contexto.svelte';
import { reducirImagen } from './util';
export const FOTOS_MAX = 80;

/** ¿La imagen viene recortada (con partes transparentes)? */
async function sinFondo(src: string): Promise<boolean> {
  const im = await cargarImagen(src), cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const g = cv.getContext('2d')!; g.drawImage(im, 0, 0, 32, 32);
  return g.getImageData(0, 0, 32, 32).data.filter((v, i) => i % 4 === 3 && v < 128).length > 40;
}
/** Guarda fotos: [nombre del jugador, archivo]. Devuelve cuántas quedaron. */
export async function guardarFotos(eq: string, pares: [string, File][]): Promise<number> {
  const c = panel(); if (!c) return 0; let n = 0;
  for (const [nombre, f] of pares) {
    const k = claveFoto(eq, nombre);
    if (!c.L[k] && Object.keys(c.L).filter(x => x.startsWith('jug:') && !x.endsWith('#')).length >= FOTOS_MAX) { c.toast(`Máximo ${FOTOS_MAX} fotos: quita las de equipos que ya no uses`); break; }
    try { const u = await reducirImagen(f, 380, 'webp'); c.L[k + '#'] = '1,0,' + (await sinFondo(u) ? 1 : 0); c.L[k] = u; n++; } catch { c.toast('No se pudo leer ' + f.name); }
  }
  if (n) c.commitLogos();
  return n;
}
export function encuadrar(eq: string, nombre: string, z: number, y: number): void {
  const c = panel(); if (!c) return; const k = claveFoto(eq, nombre) + '#'; c.L[k] = [z, y, encuadreFoto(c.L[k]).s ? 1 : 0].join(); c.commitLogos();
}
export function quitarFotos(eq: string, nombres: string[]): void {
  const c = panel(); if (!c) return; for (const x of nombres) { const k = claveFoto(eq, x); delete c.L[k]; delete c.L[k + '#']; } c.commitLogos();
}
/** Un jugador cambió de nombre: su foto lo sigue. */
export function moverFoto(eq: string, de: string, a: string): void {
  const c = panel(), x = claveFoto(eq, de), y = claveFoto(eq, a); if (!c || x === y || !c.L[x]) return;
  for (const s of ['', '#']) { c.L[y + s] = c.L[x + s]; delete c.L[x + s]; } c.commitLogos();
}
