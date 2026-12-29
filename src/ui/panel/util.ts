// Utilidades para las secciones en Svelte.
/** Equipo local (1) o visita (2). */
export function equipo(S: Estado, n: Lado): Equipo { return n === 1 ? S.team1 : S.team2; }
export const LADOS: readonly Lado[] = [1, 2];
// (logos incluidos: LOGOS_INCLUIDOS en src/comun/constantes.ts)
/** Lee un dato del estado por su ruta ("team1.name"). */
export function leerRuta(o: unknown, ruta: string): unknown { return ruta.split('.').reduce<any>((x, k) => x && x[k], o); }
/** Escribe un dato del estado por su ruta. */
export function escribirRuta(o: unknown, ruta: string, v: unknown): void { const ks = ruta.split('.'), ult = ks.pop()!; ks.reduce<any>((x, k) => x[k], o)[ult] = v; }
/** Reduce una imagen a un tamaño máximo (y a un peso máximo, en caracteres) y la devuelve como data URL. Safari no crea
 *  WebP: ahí va en PNG, o en JPEG si el original lo es (no tiene transparencia). */
export function reducirImagen(f: File, max: number, formato: 'png' | 'webp', peso = Infinity): Promise<string> {
  return new Promise((ok, mal) => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas'); let k = Math.min(1, max / Math.max(img.width, img.height)), u: string;
      do {
        cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
        cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height);
        u = cv.toDataURL('image/' + formato, .9);
        if (!u.startsWith('data:image/' + formato)) u = cv.toDataURL(f.type, .9);
        k *= .8;
      } while (u.length > peso);
      URL.revokeObjectURL(img.src); ok(u);
    };
    img.onerror = () => mal(new Error('imagen'));
    img.src = URL.createObjectURL(f);
  });
}
/** Escucha un evento en el mismo elemento (sin pasar por la delegación de Svelte): responde también a
 *  eventos que no "burbujean", como los que envían otros scripts. Uso: {@attach directo('input', fn)}. */
export function directo(tipo: string, fn: (e: Event) => void) {
  return (el: Element) => { el.addEventListener(tipo, fn); return () => el.removeEventListener(tipo, fn); };
}
/** Prefijos en la biblioteca de listas: cuerpo técnico / once y suplentes. */
export const CTK = 'CT§', XIK = 'XI§';
/** "DEFENSA" → "Defensa". */
export const capital = (v: string) => v ? v.charAt(0) + v.slice(1).toLowerCase() : v;
/** Conserva la posición de la página (y el foco) mientras se redibuja algo de largo variable. */
export function sinMoverPagina(enfocar: string | null, fn: () => void): void {
  const y = window.scrollY, x = window.scrollX;
  fn();
  const volver = () => { if (Math.abs(window.scrollY - y) > 1) window.scrollTo(x, y); };
  if (enfocar) { const el = document.querySelector<HTMLElement>(enfocar); if (el) try { el.focus({ preventScroll: true }); } catch { /* */ } }
  volver(); requestAnimationFrame(volver); setTimeout(volver, 150);
}
