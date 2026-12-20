// =====================================================================================
// Estado de la interfaz del panel (solo este dispositivo): pestaña abierta, secciones
// plegadas, vistas previas y modo noche/día. Es reactivo: al cambiarlo, Svelte actualiza
// la pantalla sola. El código heredado de src/panel/ lo usa a través de window.PVA_UI.
// =====================================================================================

/** Lo que se guarda en este navegador (clave pva2_ui_v1, mismo formato que antes de Svelte). */
export interface EstadoUI {
  /** Pestaña abierta ('all' = todas a la vez, lo usan las pruebas). */
  tab: string;
  /** Secciones: false = plegada. Si no está, está abierta. */
  secs: Record<string, boolean>;
  /** Vista previa en vivo / pre-visualización: false = oculta. */
  pv?: boolean;
  pv2?: boolean;
  /** Ancho elegido para cada ventana de vista previa (px). */
  pvw1?: number;
  pvw2?: number;
  /** Comentarista: vistas previas ocultas hacia el costado. */
  pvLado?: boolean;
  /** Datos de otras secciones (perfil de tanda abierto, escuchar música aquí…). */
  [otro: string]: unknown;
}

const CLAVE_UI = 'ui_v1';   // (en este navegador: Almacen, prefijo pva2_)
const CLAVE_TEMA = 'tema';

function cargarUI(): EstadoUI {
  let u = Almacen.leer<Partial<EstadoUI>>(CLAVE_UI);   // (dato dañado: se parte de cero)
  if (!u || typeof u !== 'object') u = {};
  return { ...u, tab: typeof u.tab === 'string' && u.tab ? u.tab : 'pre', secs: u.secs && typeof u.secs === 'object' ? u.secs : {} };
}

export const ui: EstadoUI = $state(cargarUI());

export function guardarUI(): void {
  Almacen.guardar(CLAVE_UI, $state.snapshot(ui));
}

// ---- modo noche / día ----
export type Tema = 'noche' | 'dia';
function temaGuardado(): Tema {
  return Almacen.leerTexto(CLAVE_TEMA) === 'dia' ? 'dia' : 'noche';
}
export const apariencia: { tema: Tema } = $state({ tema: temaGuardado() });

export function cambiarTema(): void {
  apariencia.tema = apariencia.tema === 'dia' ? 'noche' : 'dia';
  Almacen.guardar(CLAVE_TEMA, apariencia.tema);
}

/** Aplica el tema a la página (las variables de color están en estilos/panel.css). */
export function aplicarTema(t: Tema): void {
  if (t === 'dia') document.documentElement.dataset.tema = 'dia';
  else delete document.documentElement.dataset.tema;
}

// ---- vistas previas: la dirección la pone la sala (src/panel/sala.ts) ----
export const vistas: { 1: string; 2: string } = $state({ 1: '', 2: '' });

// ---- diseño del panel (Sistema → Diseño del panel): se guarda en este dispositivo ----
export type Diseno = 'clasico' | 'consola' | 'tactil';
/** (El diseño Compacto se eliminó: si quedó guardado, se vuelve al Clásico.) */
export const DISENOS: readonly Diseno[] = ['clasico', 'consola', 'tactil'];
const CLAVE_DISENO = 'diseno';
/** Ancho de pantalla desde el que "elegir según la pantalla" usa el diseño Táctil. */
export const ANCHO_CELULAR = 760;
function disenoGuardado(): { d: Diseno; auto: boolean } {
  const v = Almacen.leer<{ d?: Diseno; auto?: boolean }>(CLAVE_DISENO);
  const d = v && v.d && DISENOS.includes(v.d) ? v.d : 'clasico';
  return { d, auto: !!(v && v.auto) };
}
/** d: el elegido; auto: en celular (pantalla angosta) usa Táctil; ancho: ancho actual de la ventana. */
export const diseno: { d: Diseno; auto: boolean; ancho: number } = $state({ ...disenoGuardado(), ancho: typeof innerWidth === 'number' ? innerWidth : 1280 });
if (typeof window !== 'undefined') addEventListener('resize', () => { diseno.ancho = innerWidth; });
/** Diseño que se ve ahora. */
export function disenoActivo(): Diseno { return diseno.auto && diseno.ancho < ANCHO_CELULAR ? 'tactil' : diseno.d; }
function guardarDiseno(): void { Almacen.guardar(CLAVE_DISENO, { d: diseno.d, auto: diseno.auto }); }
export function elegirDiseno(d: Diseno): void {
  diseno.d = d; guardarDiseno();
  // en los diseños nuevos se parte en la pantalla "en vivo"
  if (d !== 'clasico' && ui.tab !== 'all') { ui.tab = 'live'; guardarUI(); }
}
export function disenoAuto(on: boolean): void { diseno.auto = on; guardarDiseno(); }
/** Abre una pestaña (y opcionalmente baja hasta una sección). */
export function irA(tab: string, seccion?: string): void {
  ui.tab = tab;
  if (tab === 'live' && seccion && disenoActivo() !== 'clasico') ui.dzMas = true;   // abre "Todos los controles del partido"
  guardarUI(); window.scrollTo({ top: 0 });
  if (seccion) setTimeout(() => document.querySelector(`[data-sec="${seccion}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
}
