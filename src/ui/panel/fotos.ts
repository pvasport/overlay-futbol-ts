// Fotos de los jugadores para la formación en estadio 3D. Se guardan con las imágenes del panel (L), por el UID del
// jugador (uidJugador): sirven en todos los partidos de su equipo. Encuadre (acercamiento, alto, sin fondo) en la misma clave + '#'.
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
    const k = claveFoto(c.L, eq, nombre);
    if (!c.L[k] && Object.keys(c.L).filter(x => x.startsWith('jug:') && !x.endsWith('#')).length >= FOTOS_MAX) { c.toast(`Máximo ${FOTOS_MAX} fotos: quita algunas`); break; }
    try { const u = await reducirImagen(f, 380, 'webp'); c.L[k + '#'] = '1,0,' + (await sinFondo(u) ? 1 : 0); c.L[k] = u; n++; } catch { c.toast('No se pudo leer esa imagen'); }
  }
  if (n) c.commitLogos();
  return n;
}
export function encuadrar(k: string, z: number, y: number): void {
  const c = panel(); if (!c) return; c.L[k + '#'] = [z, y, encuadreFoto(c.L[k + '#']).s ? 1 : 0].join(); c.commitLogos();
}
export function quitarFotos(claves: string[]): void {
  const c = panel(); if (!c) return; for (const k of claves) { delete c.L[k]; delete c.L[k + '#']; } c.commitLogos();
}
/** ¿Es el mismo jugador con el nombre corregido? (hasta 2 letras distintas, o un nombre o apellido agregado o quitado).
 *  Si no, es otra persona: la foto no lo sigue (queda sin jugador y se avisa en Fotos). */
export function esCorreccion(de: string, a: string): boolean {
  const [x, y] = [de, a].map(v => nombreJug('', v).slice(1)); if (!x || !y) return false;
  const px = x.split(/\s+/), py = y.split(/\s+/), [m, M] = px.length < py.length ? [px, py] : [py, px];
  if (m.length > 1 && m.length < M.length && m.every(w => M.includes(w))) return true;
  let f = Array.from({ length: y.length + 1 }, (_, j) => j);   // letras de diferencia
  for (let i = 1; i <= x.length; i++) { const g = [i]; for (let j = 1; j <= y.length; j++) g[j] = Math.min(f[j] + 1, g[j - 1] + 1, f[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1)); f = g; }
  return f[y.length] <= Math.min(2, Math.floor(x.length / 4));
}
/** Una foto sin jugador pasa a otro (no pisa la que ya tenga). */
export function pasarFoto(k: string, eq: string, a: string): void {
  const c = panel(); if (!c) return; const y = claveFoto(c.L, eq, a); if (c.L[y]) return;
  for (const s of ['', '#']) { c.L[y + s] = c.L[k + s]; delete c.L[k + s]; } c.commitLogos();
}
/** Nombre corregido: el nuevo queda con el UID (y la foto) del jugador. */
export function seguirJugador(eq: string, de: string, a: string): void {
  const c = panel(); if (!c || !esCorreccion(de, a) || c.L[claveFoto(c.L, eq, a)]) return;
  const u = uidJugador(c.L, eq, de), k = nombreJug(eq, a); if (u === uidJugador(c.L, eq, a)) return;
  c.L['jid:' + k] = u; c.commitLogos();
}
