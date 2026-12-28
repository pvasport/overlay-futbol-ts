// Base del overlay: estado recibido (S, L), utilidades de dibujo y logos.
// Todos los archivos del overlay comparten el mismo ámbito global (se cargan en orden en overlay.html).
if (new URLSearchParams(location.search).has('preview')) document.body.classList.add('preview');
const get = (o: unknown, path: string): any => path.split('.').reduce<any>((x, k) => x && x[k], o);
/** Equipo local (1) o visita (2) del estado actual / de otro estado. */
const eqS = (n: number): Equipo => (n === 2 ? S!.team2 : S!.team1);
/** ¿El cuadro bajo el reloj muestra el descuento automático (+mm:ss)? */
let descAuto = false;
const eqDe = (s: Partial<Estado> | null | undefined, n: number): Equipo | undefined => (s ? (n === 2 ? s.team2 : s.team1) : undefined);
let S: Estado | null = null, L: Logos = Object.assign({}, DEFAULT_LOGOS), prev: Estado | null = null;
/** Elemento de la página por id (existe en el HTML). Tipo amplio: campos, imágenes, videos e iframes. */
const $ = (id: string): ElementoUI => document.getElementById(id) as ElementoUI;

function toggle(el: HTMLElement, on: unknown, wasOn: unknown) {
  if (on && !wasOn) { el.classList.remove('hidden', 'out'); void el.offsetWidth; el.classList.add('in'); }
  else if (!on && wasOn) { el.classList.remove('in'); el.classList.add('out'); setTimeout(() => { if (el.classList.contains('out')) el.classList.add('hidden'); }, 600); }
}
function bump(el: HTMLElement, v: string | number) { if (el.textContent !== String(v)) { el.textContent = String(v); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } }

function paintLogos() {
  document.querySelectorAll<ElementoUI>('[data-l]').forEach(e => { const k = e.dataset.l, v = k === 'team1' ? teamLogo(S, L, 1) : k === 'team2' ? teamLogo(S, L, 2) : k === 'league' ? leagueLogo(S, L) : L[k!]; if (v && e.getAttribute('src') !== v) e.src = v as string;
    if (k === 'league') { const d = v ? '' : 'none'; e.style.display = d; if (e.parentElement?.classList.contains('league')) e.parentElement.style.display = d; } });   // ("Sin asociación": sin logo de torneo)
}
