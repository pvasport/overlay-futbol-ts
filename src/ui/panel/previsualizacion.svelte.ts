// "Mostrar en pantalla" con pre-visualización:
// 1er toque: el cambio se ve solo en la ventana "Pre-visualización" y el botón queda amarillo (no sale al aire).
// 2º toque antes de 10 s: sale al aire. Si no se vuelve a tocar, se cancela solo.
// Ocultar algo que está al aire es inmediato (un toque).
import { panel } from './contexto.svelte';

type Clave = keyof EnPantalla;
/** Qué cambia cada botón: un gráfico, o un gráfico de un equipo. */
export const BOTONES: Record<string, Clave | [Clave, Lado]> = {
  tBug: 'bug', tIntro: 'intro', tHalf: 'half', tResult: 'result', tPens: 'pens', tLower: 'lower',
  tLu1: ['lineup', 1], tLu2: ['lineup', 2], tHg1: ['holo', 1], tHg2: ['holo', 2], tChM1: ['champ', 1], tChM2: ['champ', 2],
};
const NOMBRES: Record<string, string> = { bug: 'Marcador', intro: 'Presentación', lower: 'Lower', half: 'Entretiempo', result: 'Resultado', pens: 'Penales', lineup: 'Formación', holo: 'Holograma', champ: 'Campeón' };
export const ESPERA_MS = 10000;
/** Personas: 'tPer:<id>' muestra a una; 'tPerRot' rota a las presentes. */
const esPer = (id: string): boolean => id.startsWith('tPer');
function perIds(id: string): string[] { return id === 'tPerRot' ? (panel()?.S.gente || []).filter(p => p.on).map(p => p.id) : [id.slice(5)]; }

/** Botón preparado (1er toque) y cuándo. */
export const pre = $state<{ id: string; at: number } | { id: null; at: 0 }>({ id: null, at: 0 });
/** Segundos que le quedan al botón preparado (se muestran en el mismo botón). */
export const cuenta = $state({ s: 0 });
let timer: ReturnType<typeof setTimeout> | undefined, tic: ReturnType<typeof setInterval> | undefined;
let ocultado: { id: string; t: number } | null = null;

/** Cómo quedaría "show" después de tocar ese botón. */
export function siguiente(id: string, cur: EnPantalla): EnPantalla {
  const sh: any = Object.assign({}, cur), d = BOTONES[id];
  if (esPer(id)) {   // personas: al aire saca el Lower del partido (no se tapan)
    const ids = perIds(id);
    if (ids.join() === (sh.per || []).join()) sh.per = []; else { sh.per = ids; sh.perAt = panel()?.ahora() ?? Date.now(); sh.lower = false; /* (hora de OBS) */ }
    return sh;
  }
  if (Array.isArray(d)) {
    const [k, n] = d; sh[k] = sh[k] === n ? 0 : n;
    if (k === 'lineup' && sh[k]) { sh.luAt = panel()?.ahora() ?? Date.now(); sh.luPos = 0; sh.luHasta = 0; }   // (estadio 3D: parte desde el comienzo)
    return sh;
  }
  sh[d] = !sh[d];
  if (sh[d] && d === 'half') sh.result = false;   // entretiempo y resultado usan la misma tarjeta
  if (sh[d] && d === 'result') sh.half = false;
  if (sh[d] && d === 'lower') sh.per = [];
  return sh;
}
export function alAire(S: Estado, id: string): boolean {
  if (esPer(id)) { const ids = perIds(id); return !!ids.length && ids.join() === (S.show.per || []).join(); }
  const d = BOTONES[id]; return Array.isArray(d) ? S.show[d[0]] === d[1] : !!S.show[d]; }
/** Texto del aviso en la pre-visualización. */
export function etiqueta(S: Estado, id: string): string {
  if (esPer(id)) { const p = S.gente.find(p => 'tPer:' + p.id === id); return (alAire(S, id) ? 'Ocultar ' : 'Mostrar ') + (p ? p.n : 'Personas (rotación)'); }
  const d = BOTONES[id], k = Array.isArray(d) ? d[0] : d, n = Array.isArray(d) ? d[1] : 0, nx = siguiente(id, S.show);
  const on = Array.isArray(d) ? nx[k] === n : nx[k];
  return (on ? 'Mostrar ' : 'Ocultar ') + NOMBRES[k] + (n ? ' · ' + (n === 1 ? S.team1 : S.team2).name : '');
}
function soltar(): void { clearTimeout(timer); clearInterval(tic); pre.id = null; pre.at = 0; cuenta.s = 0; }
/** Suelta el botón preparado y limpia la pre-visualización. */
export function cancelarPrevio(): void { if (!pre.id) return; soltar(); panel()?.previsualizar(null); }

export function presionar(id: string): void {
  const c = panel(); if (!c) return;
  const S = c.S, t = Date.now();
  if (ocultado && ocultado.id === id && t - ocultado.t < 400) return;   // doble clic al ocultar: el 2º clic no lo vuelve a preparar
  if (alAire(S, id)) {   // ya está al aire: un solo toque lo oculta de inmediato (sin pre-visualización)
    ocultado = { id, t };
    if (pre.id === id) soltar();
    S.show = siguiente(id, S.show); c.commit();
    c.previsualizar(pre.id ? siguiente(pre.id, S.show) : null); return;
  }
  if (pre.id === id) {
    if (/^tChM/.test(id) && t - pre.at < 500) return;   // campeón: un doble clic muy rápido no lo saca al aire
    soltar(); S.show = siguiente(id, S.show); c.previsualizar(null); c.commit(); return;
  }
  clearTimeout(timer);
  pre.id = id; pre.at = t;
  clearInterval(tic); cuenta.s = Math.ceil(ESPERA_MS / 1000);
  tic = setInterval(() => { cuenta.s = Math.max(0, Math.ceil((pre.at + ESPERA_MS - Date.now()) / 1000)); }, 250);
  timer = setTimeout(() => { soltar(); panel()?.previsualizar(null); }, ESPERA_MS);
  c.previsualizar(siguiente(id, S.show));
}
