// Registro del panel (caja negra): anota en este equipo lo que se toca, lo que cambia y los errores, y queda guardado
// aunque el navegador se reinicie. Una señal cada 2 s deja ver si la página se cortó sola (reinicio inesperado).
// Nada sale del equipo: se descarga como archivo de texto desde Sistema → Versión.
import { panel } from './contexto.svelte';
import { ui } from '../estado.svelte';
import { EQUIPO_LIVIANO } from './motor-musica';

const K = 'pva2_reg', KV = 'pva2_reg_vivo', MAX = 3000;
const hora = (t: number) => new Date(t).toTimeString().slice(0, 8);
let L: string[] = [];
try { L = JSON.parse(localStorage.getItem(K) || '[]'); } catch { /* registro dañado: parte de cero */ }
export const registro = $state({ n: L.length, r: L.filter(x => x.includes('REINICIO')).length });

function guardar(): void {
  try { localStorage.setItem(K, JSON.stringify(L)); } catch { L.splice(0, L.length >> 1); try { localStorage.setItem(K, JSON.stringify(L)); } catch { /* sin espacio */ } }
}
/** Anota una línea (con la hora) y la guarda al instante: si el navegador se cae justo después, queda escrita. */
export function anotar(s: string): void {
  L.push(hora(Date.now()) + ' ' + s); if (L.length > MAX) L.splice(0, L.length - MAX);
  guardar(); registro.n = L.length; if (s.includes('REINICIO')) registro.r++;
}

type Win = Window & { MUE?: { status: { state: string }; ctxState: string; trackId: string | null; ambId: string } };
/** Lo que interesa del momento: tanda, ambiente, efecto, música, gráficos, vistas y audio del panel. */
function foto(): string {
  const S = panel()?.S, m = (window as Win).MUE, v = (n: string) => !!document.getElementById(n)?.getAttribute('src');
  if (!S) return '';
  const sh = S.show as unknown as Record<string, unknown>, al = Object.keys(sh).filter(k => sh[k] === true).join(',');
  return `tanda=${S.tanda?.on ? 'ON ' + S.tanda.prof + ' bloque=' + S.tanda.cur : 'off'} amb=${S.amb?.id || '-'}${S.amb?.tanda ? '(tanda)' : ''} fx=${S.fx?.id || '-'} música=${S.music?.on ? S.music.track : 'off'}`
    + ` aire=[${al}] vistas=${v('pvf') ? 'A' : ''}${v('pvf2') ? 'P' : ''} escuchar=${ui.muMon ? 'sí' : 'no'}`
    + (m ? ` audio=${m.ctxState}/${m.status.state}/${m.trackId || '-'}/${m.ambId || '-'}` : '');
}
const memoria = () => { const p = performance as Performance & { memory?: { usedJSHeapSize: number } }; return p.memory ? ' mem=' + Math.round(p.memory.usedJSHeapSize / 1e6) + 'MB' : ''; };

// ---- al abrir: ¿la vez anterior se cortó sola? ----
try {
  const a = JSON.parse(localStorage.getItem(KV) || 'null') as { t: number; ok?: boolean; f?: string } | null;
  if (a && !a.ok) anotar(`⚠ REINICIO INESPERADO: la página se cortó sola; última señal ${hora(a.t)} · ${a.f || ''}`);
} catch { /* sin señal anterior */ }
anotar(`── Panel abierto · v${typeof STATE_VERSION === 'string' ? STATE_VERSION : '?'} · ${innerWidth}x${innerHeight}@${devicePixelRatio} · ${EQUIPO_LIVIANO ? 'celular' : 'computador'} · ${navigator.userAgent}`);

let ultima = '', cuenta = 0, cerrada = false;
setInterval(() => {
  const f = foto();
  if (f && f !== ultima) { if (ultima) anotar('estado: ' + f); ultima = f; }   // cambió algo importante
  if (++cuenta % 15 === 0) anotar('señal: ' + f + memoria());                 // cada 30 s, aunque no cambie nada
  if (!cerrada) try { localStorage.setItem(KV, JSON.stringify({ t: Date.now(), f })); } catch { /* */ }
}, 2000);

// ---- lo que se toca ----
addEventListener('click', e => {
  const b = (e.target as Element | null)?.closest?.('button,a,input,select,label,[role=button],[data-tab],[data-tk]') as HTMLElement | null;
  if (!b) return;
  const d = Object.entries(b.dataset).map(([k, x]) => k + '=' + x).join(' ');
  anotar(`toque: ${b.tagName.toLowerCase()}${b.id ? '#' + b.id : ''}${d ? ' [' + d + ']' : ''} "${(b.innerText || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`);
}, true);
addEventListener('error', e => anotar(`✖ error: ${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
addEventListener('unhandledrejection', e => anotar('✖ promesa: ' + String(e.reason && (e.reason as Error).message || e.reason).slice(0, 200)));
addEventListener('visibilitychange', () => anotar('pantalla: ' + document.visibilityState));
addEventListener('online', () => anotar('red: con internet'));
addEventListener('offline', () => anotar('red: sin internet'));
addEventListener('pageshow', e => { cerrada = false; if (e.persisted) anotar('volvió desde la memoria del navegador'); });
addEventListener('pagehide', () => { cerrada = true; anotar('página cerrada o recargada a mano'); try { localStorage.setItem(KV, JSON.stringify({ t: Date.now(), ok: true })); } catch { /* */ } });

/** Descarga el registro como archivo de texto. */
export function descargarRegistro(): void {
  anotar('descarga del registro · ' + foto());
  const a = document.createElement('a'), d = new Date();
  a.href = URL.createObjectURL(new Blob([L.join('\n') + '\n'], { type: 'text/plain' }));
  a.download = `registro-panel-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${hora(+d).replace(/:/g, '').slice(0, 4)}.txt`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
export function borrarRegistro(): void { L = []; guardar(); registro.n = 0; registro.r = 0; anotar('registro borrado'); }
