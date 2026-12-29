// =====================================================================================
// Modelo de datos del marcador (Etapa 2).
// Misma forma que los mensajes de la versión original (compatibles entre sí), pero cada
// dato queda clasificado en tres grupos:
//   · Constantes ......... nunca cambian (servidores, temas de música, paletas incluidas…) → constantes.ts
//   · ConfigPartido ...... se arma en Pre-partido y queda fija durante el juego (equipos, logos, textos…)
//   · EstadoVivo ......... cambia todo el tiempo durante el partido (marcador, reloj, gráficos al aire…)
// Además: Biblioteca (recursos que agrega el usuario: datos con {llaves}, logos, imágenes, videos).
// Este archivo solo declara tipos: no genera código.
// =====================================================================================

type Lado = 1 | 2;
type ClaveEquipo = 'team1' | 'team2';
type IdTema = string;            // id de un tema de música (MUS_TRACKS)
type Color = string;             // '#RRGGBB'
type Url = string;               // ruta relativa, https: o data:

// ---------- Jugadores y equipos ----------
interface Jugador { num: string; name: string; pos?: string }
interface Puesto { num: string; name: string }
type Esquema = '4-3-3' | '4-4-2';
interface OnceTitular { gk: Puesto[]; def: Puesto[]; mid: Puesto[]; fwd: Puesto[] }
interface RondaCamino { round: string; rival: string; gf: string; gc: string; pen: string }
interface MiembroCT { role: string; name: string }
interface Goleador { name: string; goals?: number | string; [k: string]: unknown }
interface Holograma { path: RondaCamino[]; scorers: Goleador[]; staff: MiembroCT[] }
interface Gol { min?: number | string; name?: string; [k: string]: unknown }

/** Datos de un equipo que se definen antes del partido y no cambian durante el juego. */
interface EquipoConfig {
  logo: 'team1' | 'team2';       // (formato antiguo) referencia al logo; se mantiene para leer datos antiguos
  /** Logo elegido de la biblioteca de equipos (id). Vacío = automático por el nombre del equipo. Viaja con el equipo. */
  logoId?: string;
  kit: string;
  name: string;
  abbr: string;
  formation: Esquema;
  roster: string;                // plantel en texto (una línea por jugador)
  xi: OnceTitular;
  subs: Puesto[];
  holo: Holograma;
}
/** Lo que le pasó a un jugador en el partido (Comentarista): amarillas, expulsado (r) y si salió de la cancha (o). */
interface EstadoJugador { y?: number; r?: 1; o?: 1 }
/** Datos de un equipo que cambian durante el partido. */
interface EquipoVivo {
  score: number;
  yellow: number;
  red: number;
  goals: Gol[];
  /** Por jugador (clave: claveJugador). */
  ply?: Record<string, EstadoJugador>;
}
type Equipo = EquipoConfig & EquipoVivo;

// ---------- Partes del estado ----------
interface Colores { main: Color; dark: Color; accent: Color }
interface PaletaGuardada { n: string; main: Color; dark: Color; accent: Color }
interface Reloj { running: boolean; startedAt: number; baseMs: number }
interface EnPantalla { bug: boolean; intro: boolean; result: boolean; half: boolean; pens: boolean; lineup: number; holo: number; champ: number; lower: boolean;
  /** Personas: ids pedidas (una, o los presentes en rotación) y cuándo se pidió (reinicia los turnos). */
  per: string[]; perAt: number;
  /** Formación en estadio 3D: desde cuándo corre (hora de OBS), desde qué segundo y dónde se detiene (0 = sigue sola). */
  luAt?: number; luPos?: number; luHasta?: number }
/** Formación en estadio 3D: fondo, forma de las tarjetas, estilo de la cortina y logo de la cortina. */
interface Ajustes3D { f: 'atardecer' | 'dia' | 'noche' | 'camara'; t: 'escudo' | 'placa' | 'circulo'; c: 'arco' | 'diagonal' | 'barras'; l: 'pva' | 'equipo';
  /** Cámara (VISTAS de lib3d/alineacion3d.js) · m: final en movimiento · i: en las laterales, el local va a la derecha. */
  v: string; m: '' | '1'; i: '' | '1' }
/** Overlay inferior "Lower" del partido: diseño (1–6) y lo cambiado solo para este partido. Lo que falta se hereda:
 *  campeonato = título de la Presentación, división = su subtítulo, nombres de los equipos, color del escudo, pie de omisión. */
interface AjustesLower { d: number; camp?: string; div?: string; n1?: string; n2?: string; c1?: Color; c2?: Color; pie?: string }
/** Foto de jugador junto a la formación (por nombre del equipo, en L['cam:' + NOMBRE]): diseño (0 = sin foto, 1, 2, 4, 6),
 *  rostro (0 = al azar por partido), colores (vacío = del logo), diseño de la camiseta y escudo en el pecho. */
/** Una prenda del jugador 3D: color, degradado opcional hacia un segundo color y su ángulo (0 = de arriba abajo,
 *  90 = de izquierda a derecha). Color vacío = por omisión (ver colores3dFinales). */
interface Prenda3D { c: string; c2: string; g: boolean; a: number }
/** Colores del jugador 3D de un equipo (por su nombre, en L['c3d:' + NOMBRE]): camiseta, detalles (cuello y puños),
 *  short y medias. */
interface Colores3D { cam: Prenda3D; det: string; sho: Prenda3D; med: Prenda3D }
/** j3d: jugador 3D junto a la formación ('' = no, 'celebra' = brazos arriba, 'domina' = dominando el balón; reemplaza a la foto). */
interface FotoEquipo { d: number; r: number; c1: string; c2: string; pat: string; esc: boolean; lg: AjusteLogo; au: AjusteLogo; j3d: '' | 'celebra' | 'domina' }
/** Escudo o auspiciador en la camiseta: corrimiento (px), tamaño (%), transparencia (%) y estampado (toma pliegues y sombras). */
interface AjusteLogo { x: number; y: number; s: number; o: number; e: boolean }
/** Persona de la transmisión (Biblioteca → Personas). on = presente hoy (entra en la rotación). Foto: L['per:' + id]. */
interface Persona { id: string; n: string; r: string; red?: string; on?: boolean }
/** Overlay "Personas": diseño (1–6), qué se ve (foto, red social, nombre y rol) y segundos de cada turno (0 = fijo). */
interface AjustesPersonas { d: number; foto: boolean; red: boolean; nr: boolean; seg: number }
interface FilaHolo { k: 'path' | 'scorers' | 'staff'; on: boolean }
type PerfilTanda = 'ini' | 'ent' | 'fin';
interface Musica {
  on: boolean; track: IdTema; mode: 'loop' | 'full'; seq: number; at: number; pos: number;
  duck: boolean; vol: number; np: boolean; auto: boolean; fade: number;
  ptrack: Record<PerfilTanda, IdTema>; byTanda: number;
}
/** pid: tanda de qué partido (solo la pre-visualización revisa la de otro; al aire va siempre la del activo). */
interface TandaAlAire { on: boolean; mode: 'manual' | 'auto' | string; cur: string; at: number; run: number; prof: PerfilTanda; pid?: string }
interface Penales { t1: string[]; t2: string[]; slots: number }
/** Lo propio de cada partido. El partido activo lo tiene en el estado; los demás guardan aquí su copia. */
type ClavePartido = 'team1' | 'team2' | 'leagueLogoId' | 'subtitle' | 'introTitle' | 'introSub' | 'resultTitle' | 'halfTitle'
  | 'stadium' | 'champTitle' | 'champSub' | 'added' | 'period' | 'clock' | 'pens'
  | 'colors' | 'palette' | 'holoPos' | 'holoStyle' | 'holoRows' | 'holoPlayer' | 'lineupMode' | 'lower';
type DatosPartido = Pick<Estado, ClavePartido>;
/** Un partido de la jornada (Pre-partido → Partidos). */
interface Partido {
  id: string;
  /** El partido DEFAULT: existe siempre y no se puede borrar. */
  def?: true;
  /** Tipo de torneo: de equipos (omisión; el torneo es su asociación) o de asociaciones (lo organiza ARFA; los equipos son asociaciones). */
  tipo?: 'asoc';
  /** Lo que este partido no lleva (false): formaciones, holograma (camino a la final), campeonato. */
  form?: false; holo?: false; camp?: false;
  /** Al duplicar: su tanda parte como copia de la de este partido (lo usa el panel al crearla). */
  tdDe?: string;
  /** Minutos por tiempo (10–45). El total es el doble. Al pasarse, el reloj se congela y corre el descuento. */
  min: number;
  /** Extra Tiempo (dos tiempos de etMin minutos) y definición a penales. */
  et: boolean; etMin: number; pen: boolean;
  /** Copia de lo propio del partido mientras no está activo. */
  datos?: DatosPartido;
}

/** Estado completo tal como viaja por MQTT (tema /state). */
interface Estado {
  team1: Equipo; team2: Equipo;
  // textos del partido
  subtitle: string; introTitle: string; introSub: string; resultTitle: string; halfTitle: string;
  stadium: string; champTitle: string; champSub: string;
  /** Logo del torneo / asociación (id en la biblioteca de asociaciones). Vacío = el incluido por omisión. */
  leagueLogoId?: string;
  // apariencia
  colors: Colores; palette: string; palettes: PaletaGuardada[];
  bugSize: 's' | 'm' | 'l'; bugShape: 'classic' | 'pill' | 'angular';
  lite: boolean; lineupMode: 'list' | 'pitch' | '3d'; lu3d: Ajustes3D;
  holoPos: 'left' | 'center' | 'right'; holoStyle: 'glass' | 'solid'; holoRows: FilaHolo[]; holoPlayer: boolean;
  pensStyle: 'duel' | 'bar';
  lower: AjustesLower;
  gente: Persona[]; per: AjustesPersonas;
  // en vivo
  added: number; period: string; clock: Reloj; show: EnPantalla;
  goal: { team: number; id: number }; cardEv: { team: number; type: string; id: number; p?: Puesto };   // type: yellow | yellow2 (2.ª amarilla: expulsión) | red
  /** Último cambio de jugador (Comentarista): sale o, entra i. El overlay lo muestra 10 s. */
  subEv: { team: number; o: Puesto; i: Puesto; id: number };
  music: Musica; tanda: TandaAlAire; pens: Penales;
  /** Última cortina suelta: logo de PVA (0) o de un equipo. */
  cort: { id: number; lg: 0 | Lado };
  /** Efecto de la botonera (FX_LISTA): seq cambia en cada toque, at = cuándo (reloj corregido); id '' = detener. */
  fx: { id: string; seq: number; at: number; vol: number; gol?: boolean };
  /** Pirotecnia automática 2 s después de cada ¡GOL! (por omisión, sí). */
  fxGol?: boolean;
  /** Ambiente de estadio en loop (AMB_LISTA); id '' = apagado; tanda: lo apagó la tanda Entretiempo (salida larga). */
  /** desde: no entra antes de ese instante (túnel de salida); tunel: lo programó la tanda que se encendió en ese instante. */
  /** at: cuándo se puso (hora de OBS); entre esto y un video del túnel con ambiente, manda lo más reciente. */
  amb?: { id: string; vol: number; tanda?: boolean; at?: number };
  // sistema
  sys: { purge: number };
  // biblioteca de recursos (Etapa 7) — los datos livianos viajan con el estado
  bib?: BibliotecaLiviana;
  // bloqueo "Partido en curso" (Etapa 5)
  lock?: { on: boolean; at?: number; until?: number };
  // partidos de la jornada: solo uno activo (sus datos son los del estado)
  partidos: Partido[]; partidoActivo: string;
  /** Versión del catálogo inicial (asociaciones y equipos) ya cargada en esta sala. */
  semilla?: number;
}

// ---------- Los tres grupos ----------
/** Claves del estado que son configuración del partido (fijas durante el juego). */
type ClaveConfig = 'leagueLogoId' | 'subtitle' | 'introTitle' | 'introSub' | 'resultTitle' | 'halfTitle' | 'stadium' | 'champTitle' | 'champSub'
  | 'colors' | 'palette' | 'palettes' | 'bugSize' | 'bugShape' | 'lite' | 'lineupMode'
  | 'holoPos' | 'holoStyle' | 'holoRows' | 'holoPlayer' | 'pensStyle';
/** Configuración del partido: solo lectura para todo el código, salvo el Store. */
type ConfigPartido = Readonly<Pick<Estado, ClaveConfig>> & {
  readonly team1: Readonly<EquipoConfig>;
  readonly team2: Readonly<EquipoConfig>;
};
/** Estado en vivo del partido. */
type EstadoVivo = Readonly<Omit<Estado, ClaveConfig | 'team1' | 'team2'>> & {
  readonly team1: Readonly<EquipoVivo>;
  readonly team2: Readonly<EquipoVivo>;
};

// ---------- Logos (tema /logos) ----------
interface LogoGaleria { id: string; n: string; src: Url }
/** Un logo de una biblioteca (equipos, o asociaciones y torneos). Los incluidos usan su archivo como id. */
/** solo: 'torneo' = logo que representa solo un campeonato (no se ofrece para equipos). */
interface LogoBib {
  id: string; n: string;
  /** Imagen; vacía = se muestran las iniciales del nombre. */
  src: Url; alias?: string[]; pre?: boolean; solo?: 'torneo';
  /** Equipo: id de su asociación (en la biblioteca de asociaciones). Equipo y asociación: abreviatura (hasta 12). */
  a?: string; ab?: string;
}
/** Logos e imágenes. Las bibliotecas de equipos (eq) y de asociaciones/torneos (tor) se guardan aparte
 *  (temas /logoseq y /logostor); aquí se juntan solo en memoria para dibujar. */
interface Logos {
  /** Imágenes de la Biblioteca para la tanda. */
  bimg?: LogoGaleria[];
  /** Logos antiguos aún sin clasificar (equipo o asociación). */
  lib?: LogoGaleria[];
  /** En memoria: biblioteca de equipos y de asociaciones/torneos. */
  eq?: LogoBib[];
  tor?: LogoBib[];
  /** (Formato antiguo: logo de cada equipo y del torneo; se migra a las bibliotecas.) */
  team1?: Url; team2?: Url; league?: Url;
  [k: string]: Url | LogoGaleria[] | LogoBib[] | undefined;
}

// ---------- Planteles guardados (tema /rosters) ----------
/** nombreEquipo → plantel en texto; 'xi:'+equipo → once en JSON; 'ct:'+equipo → cuerpo técnico. */
type Planteles = Record<string, string>;

// ---------- Tanda (tema /tanda) ----------
// los campos de cada bloque dependen de su tipo (ver TND_TYPES): se dejan abiertos
interface BloqueTanda { id: string; type: string; on: boolean; label: string; dur?: number; lock?: boolean; [k: string]: any }
interface PerfilTandaDatos { stripT: string; blocksTotal?: number; blocks: BloqueTanda[] }
interface Tanda {
  g: { main: Color; dark: Color; acc: Color; wm?: Url; strip?: boolean; endOff?: boolean; [k: string]: unknown };
  profiles: Record<PerfilTanda, PerfilTandaDatos>;
  /** Plantillas: en memoria apuntan a las del conjunto (compartidas); no se guardan dentro de cada tanda. */
  tpl: BloqueTanda[];
  _prof?: PerfilTanda;
  blocks?: BloqueTanda[];
}

/** Canal "/tanda": una tanda por partido (por id de partido) y las plantillas de bloques, compartidas por todas. */
interface ConjuntoTandas { v: 2; tandas: Record<string, Tanda>; tpl: BloqueTanda[] }

// ---------- Biblioteca de recursos (Etapa 7) ----------
type TipoRecurso = 'logo' | 'imagen' | 'video';
interface Recurso<T extends TipoRecurso = TipoRecurso> {
  id: string;          // 'logo:colo-colo'
  tipo: T;
  nombre: string;
  src: Url;            // logos/imágenes: data:image/webp…  · videos: ruta en el repositorio (videos/usuario/…)
  dur?: number;        // videos: duración en segundos
  creado: number;
}
/** Parte liviana de la biblioteca: viaja dentro del estado (datos con {llaves} y lista de videos). */
interface BibliotecaLiviana {
  datos: Record<string, string>;           // { whatsapp: '+56 9 …', instagram: '@pvasport' }
  videos: Recurso<'video'>[];
}
/** Biblioteca completa (las imágenes viajan con los logos, que ya se reducen a WebP). */
interface Biblioteca extends BibliotecaLiviana {
  logos: Recurso<'logo'>[];
  imagenes: Recurso<'imagen'>[];
}

// ---------- Mensajes de estado del overlay de OBS (tema /musicst) ----------
interface InformeMedios {
  musOk: IdTema[]; musDec: IdTema[]; vidOk: number; vidTot: number; vidMiss: string[];
  lastVid: { clip: string; ms: number } | null; disk: number | null; ver: string; sw: boolean;
  cuts: number; cutMax: number;
}

// ---------- interfaz ----------
/** Elemento del HTML usado por las vistas: cualquier elemento con lo propio de campos, imágenes, videos e iframes. */
interface ElementoUI extends HTMLInputElement {
  // propio de otros tipos de elemento que usan las vistas (listas, iframes, videos, lienzos)
  options: HTMLOptionsCollection; selectedIndex: number;
  contentWindow: WindowProxy | null;
  paused: boolean; currentTime: number; play(): Promise<void>; pause(): void;
  getContext(id: '2d'): CanvasRenderingContext2D | null;
  // las búsquedas dentro del elemento devuelven elementos del mismo tipo amplio
  querySelector<E extends Element = ElementoUI>(selectors: string): E | null;
  querySelectorAll<E extends Element = ElementoUI>(selectors: string): NodeListOf<E>;
  closest<E extends Element = ElementoUI>(selectors: string): E | null;
  /** datos auxiliares que el panel guarda en algunos elementos */
  _h?: any; _items?: { n: string; src: Url; id?: string }[]; _all?: Paleta[]; _list?: { k: string; sala: string; d: any; at: number }[]; _init?: boolean; _k?: number;
}
/** Lo que el overlay y el panel dejan en window (pruebas, depuración y el jugador 3D). */
interface Window {
  MUS?: MotorMusica; SWINFO?: { mb: number | null; n: number; ver: string }; swAsk?: (m: string) => void;
  P3D?: { mount?: (...a: any[]) => any; [k: string]: any }; A3D?: { set(d: unknown, fresco?: boolean): void; cortina(o: unknown): void; precargar(d: unknown): void; [k: string]: any }; P3D_STATUS?: string;
  __S?: () => Estado; __commit?: () => void; __TT?: () => Tanda | null; __L?: () => Logos; __LIB?: () => Planteles;
}
