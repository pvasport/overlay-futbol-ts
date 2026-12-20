// Partidos de Pre-Live: crear, abrir (la fila abierta es el partido que se edita) y expandir/contraer.
// Se usa desde la sección Partidos y desde la barra de pestañas (＋ Crear partido, ⇕).
import { cambiar, estado } from './contexto.svelte';
import { ui, guardarUI } from '../estado.svelte';

/** Subsecciones de cada partido (dentro de su fila). */
const SUBSECCIONES = ['ptajustes', 'equipos', 'formaciones', 'holograma', 'textos', 'lower', 'colores'] as const;

/** Fila abierta (= partido que se edita); '' = todas cerradas. Solo una a la vez. La primera vez, la del activo. */
export const partidoAbierto = (): string => (ui.partidoEdit === undefined ? estado()?.partidoActivo || '' : (ui.partidoEdit as string) || '');
export function abrirPartido(id: string): void { ui.partidoEdit = id; guardarUI(); }

/** Partido nuevo EN BLANCO (equipos vacíos; colores, holograma y formación por omisión) o copia de uno (marcador en cero). Abre su fila.
 *  Su tanda la crea el panel: copia de la tanda DEFAULT (o de la del partido duplicado). */
export function crearPartido(base?: Partido): void {
  let id = '';
  cambiar(S => {
    const p = nuevoPartido(), limpio = datosNuevos();
    let d = limpio;
    if (base) {
      Object.assign(p, { min: base.min, et: base.et, etMin: base.etMin, pen: base.pen, tdDe: base.id });   // su tanda: copia de la de ese partido
      for (const k of ['tipo', 'form', 'holo', 'camp'] as const) if (base[k] !== undefined) (p as unknown as Record<string, unknown>)[k] = base[k];
      d = structuredClone(datosDe(S, base.id)!);
      for (const t of [d.team1, d.team2]) Object.assign(t, { score: 0, yellow: 0, red: 0, goals: [], ply: {} });
      Object.assign(d, { clock: limpio.clock, period: limpio.period, added: 0, pens: limpio.pens });
    } else for (const t of [d.team1, d.team2]) Object.assign(t, { name: '', abbr: '', logoId: '' });
    p.datos = d; S.partidos.push(p); id = p.id;
  });
  if (id) abrirPartido(id);
}

/** ¿Está todo abierto? En Pre-Live: una fila abierta con todas sus subsecciones. */
export function todoAbiertoPre(): boolean { return !!partidoAbierto() && SUBSECCIONES.every(k => ui.secs[k] !== false); }
/** Expandir (abre la fila del partido activo si no hay otra abierta) o contraer las filas de partidos. */
export function expandirPre(abrir: boolean): void {
  if (abrir) { for (const k of SUBSECCIONES) ui.secs[k] = true; if (!partidoAbierto()) ui.partidoEdit = estado()?.partidoActivo || ''; }
  else ui.partidoEdit = '';
  guardarUI();
}
