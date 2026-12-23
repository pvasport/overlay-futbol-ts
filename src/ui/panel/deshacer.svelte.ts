// "Deshacer": después de cada acción en vivo (gol, tarjeta, reloj, periodo, tiempo agregado, sacar todo) queda
// durante 10 s un botón que devuelve exactamente lo que esa acción cambió. Solo la última acción.
import { cambiar, panel } from './contexto.svelte';

const DESHACER_MS = 10000;
type Restaurar = Record<string, unknown>;
export const deshacer = $state<{ txt: string; hasta: number; quedan: number }>({ txt: '', hasta: 0, quedan: 0 });
let restaurar: Restaurar | null = null, tic: ReturnType<typeof setInterval> | undefined;
/** Claves que nunca se deshacen: avisos de animación (gol, tarjeta) y el bloqueo. */
const NUNCA = new Set(['goal', 'cardEv', 'subEv', 'fx', 'amb', 'lock']);

/** Ejecuta una acción y, si cambió algo, deja disponible "Deshacer". */
export function conDeshacer(txt: string, accion: () => void): void {
  const c = panel(); if (!c) { accion(); return; }
  const antes = structuredClone(c.S) as Estado;
  accion();
  const d = Conexion.calcularCambio(antes, c.S), r: Restaurar = {}, A = antes as unknown as Record<string, Record<string, unknown>>;
  for (const k of Object.keys(d)) {
    if (NUNCA.has(k)) continue;
    if (k === 'team1' || k === 'team2') { const sub: Record<string, unknown> = {}; for (const j of Object.keys(d[k] as object)) sub[j] = structuredClone(A[k][j]); r[k] = sub; }
    else r[k] = structuredClone(A[k]);
  }
  if (!Object.keys(r).length) return;
  restaurar = r; deshacer.txt = txt; deshacer.hasta = Date.now() + DESHACER_MS; deshacer.quedan = Math.ceil(DESHACER_MS / 1000);
  clearInterval(tic);
  tic = setInterval(() => { deshacer.quedan = Math.max(0, Math.ceil((deshacer.hasta - Date.now()) / 1000)); if (!deshacer.quedan) olvidar(); }, 250);
}
export function olvidar(): void { clearInterval(tic); restaurar = null; deshacer.txt = ''; deshacer.hasta = 0; deshacer.quedan = 0; }
/** Devuelve lo que cambió la última acción. */
export function deshacerUltima(): void {
  const r = restaurar; if (!r) return;
  const txt = deshacer.txt;
  const volver = () => cambiar((S, c) => {
    const s = S as unknown as Record<string, unknown>; fxQuitarGol(S, c.ahora());   // un gol deshecho no lanza su pirotecnia
    for (const [k, v] of Object.entries(r)) {
      if (k === 'team1' || k === 'team2') Object.assign(s[k] as object, structuredClone(v));
      else s[k] = structuredClone(v);
    }
  });
  const c = panel(); if (c) c.conPermiso(volver); else volver();   // (un cambio de jugador se deshace aunque esté el bloqueo)
  olvidar();
  panel()?.toast('↶ Deshecho: ' + txt, true);
}
