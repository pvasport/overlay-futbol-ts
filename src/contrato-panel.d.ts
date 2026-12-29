// =====================================================================================
// Contrato entre el código del panel (src/panel/) y la interfaz en Svelte (src/ui/).
// El panel se lo entrega a Svelte al terminar de cargar (src/panel/puente.ts). Cada sección
// que pasa a Svelte usa SOLO esto: así no depende de nombres internos de otras secciones.
// =====================================================================================
interface ContextoPanel {
  /** Estado del partido (se cambia directamente y después se llama a commit o publish). */
  readonly S: Estado;
  /** Logos actuales. */
  readonly L: Logos;
  /** Envía el estado a OBS al tiro y redibuja el panel. */
  commit(): void;
  /** Envía el estado a OBS (agrupado, para lo que se escribe tecla a tecla). */
  publish(alTiro?: boolean): void;
  /** Aviso flotante. */
  toast(msg: string, bueno?: boolean): void;
  /** Botón con confirmación ("¿Seguro? Clic de nuevo"). */
  /** Redibuja el panel (las secciones que aún no están en Svelte). */
  repintar(): void;
  /** Envía las imágenes y los logos sin clasificar a OBS y redibuja. */
  commitLogos(): void;
  /** Envía la biblioteca de logos de equipos / de asociaciones y torneos (cada una por su tema) y redibuja. */
  /** aProposito: se borraron a propósito (solo así se envía una lista vacía). */
  commitLogosEq(aProposito?: boolean): void;
  commitLogosTor(): void;
  /** "Restablecer todo": valores iniciales (conserva logos subidos y paletas propias). */
  reiniciarTodo(): void;
  /** Aplica una paleta (también cambia los colores de la tanda) y la envía. */
  aplicarPaleta(p: Paleta): void;
  /** Hora corregida con el reloj del servidor (ms). */
  ahora(): number;
  /** Bloqueo "Partido en curso". */
  bloqueado(): boolean;
  bloquear(on: boolean, msg?: string): void;
  /** Cambio que vale aunque esté el bloqueo "Partido en curso" (cambios de jugador y expulsiones del Comentarista). */
  conPermiso(f: () => void): void;
  /** Sin bloqueo automático al iniciar el reloj (?nolock, pruebas). */
  readonly sinBloqueo: boolean;
  /** Código de la sala. */
  readonly sala: string;
  /** Muestra en la ventana de pre-visualización cómo quedaría la pantalla (null = igual que al aire). */
  previsualizar(show: EnPantalla | null): void;
  /** Revisión de un bloque de la tanda en la pre-visualización (texto del aviso), o null. */
  revisionTanda(): string | null;
  /** Tanda comercial (bloques de los tres perfiles), o null si aún no llega. */
  readonly TT: Tanda | null;
  /** Tanda del partido activo (la que sale al aire). */
  readonly TA: Tanda | null;
  /** Partido de la tanda que se ve (TT). */
  readonly tandaPid: string;
  /** Guarda en este navegador y en la cuenta (todos sus equipos) servidores, claves del privado o la llave de GitHub. */
  ajustesGuardar(c: Partial<{ red: Red; panel: { u: string; p: string } | null; obs: { u: string; p: string } | null; ghRepo: string; ghToken: string }>): Promise<void>;
  elegirTanda(pid: string): void;
  /** Envía la tanda a OBS (agrupado mientras se escribe; alTiro = de inmediato) y la guarda. */
  publicarTanda(alTiro?: boolean): void;
  /** Reemplaza toda la tanda (p. ej. "Restablecer al ejemplo") y la envía. */
  reemplazarTanda(t: Tanda): void;
  /** Revisión de un bloque solo en la pre-visualización (tanda apagada). */
  revisarBloque(i: number): void;
  terminarRevision(): void;
  revision(): { i: number; id: string } | null;
  /** Cómo está guardada la tanda (servidor y nube). */
  tandaGuardado(): { servidor: 'ok' | 'pend' | 'off'; nube: 'ok' | 'pend' | 'error' | 'sin'; at: number; error: string };
  /** Guarda la tanda ya y la comprueba en la nube. */
  tandaGuardarAhora(): Promise<{ ok: boolean; msg: string }>;
  nubeComprobar(tema: '/tanda' | '/logos', igual: (d: any) => boolean): Promise<{ ok: boolean; msg: string }>;
  /** Selector de imagen de la Biblioteca (📚). */
  elegirDeBiblioteca(boton: HTMLElement, alElegir: (src: string, ref: string) => void): void;
  /** Biblioteca de listas guardadas (planteles, once y suplentes, cuerpo técnico). Se cambia directamente. */
  readonly LIB: Planteles;
  /** Envía la biblioteca de listas y redibuja. */
  publicarListas(): void;
  /** Música: texto de la última orden ("OBS sonó en … ms"), tiempo de respuesta de este panel y si tiene conexión. */
  /** nivel: pico [izq, der] en dBFS de lo que sale del overlay de OBS (último segundo y medio), o null si no llega */
  musica(): { orden: string; rtt: number; enLinea: boolean; nivel: number[] | null; ambiente: { lv: number[]; g: number } | null };
  /** Registra una orden de música (para medir cuánto tarda OBS en sonar); conAviso: muestra "esperando a OBS". */
  ordenMusica(seq: number, conAviso?: boolean): void;
  /** Avisa (sin bloquear) si a OBS le falta descargar ese tema o los videos de esos bloques. */
  avisarSiFaltaEnOBS(tema: string | null, bloques?: BloqueTanda[]): void;
  /** Datos de la conexión con OBS (para el indicador de la cabecera y Sistema → Conexión con OBS). */
  conexion(): DatosConexion;
  /** Vuelve a enviar marcador, logos, planteles y tanda. */
  reenviarTodo(): void;
  /** Toma la configuración actual como la vigente para el bloqueo (después de restaurar o importar). */
  fijarConfig(): void;
  /** Respaldo: todo lo de la sala (estado, logos, listas, tanda). */
  respaldoDatos(): RespaldoPanel;
  /** Aplica un respaldo; mezclarListas: las listas del respaldo ganan a las de este equipo. */
  respaldoAplicar(datos: RespaldoPanel, mezclarListas: boolean): void;
  /** Inicio de sesión en la nube: devuelve el error en palabras, o '' si entró. */
  entrar(email: string, clave: string): Promise<string>;
  /** Cierra la sesión (lo pendiente se guarda antes). */
  salir(): Promise<void>;
  /** Cambia a otra sala (Recrear sala): se recarga el panel. */
  cambiarSala(r: string): void;
}
interface RespaldoPanel {
  app?: string;
  version?: string;
  savedAt?: number;
  room?: string | null;
  state: Estado;
  logos?: Logos;
  rosters?: Planteles;
  tanda?: ConjuntoTandas | Tanda | null;   // (una sola tanda: respaldo de una versión anterior)
  /** Bibliotecas de logos (respaldos nuevos; los antiguos traen los logos dentro de "logos"). */
  logosEquipos?: LogoBib[];
  logosEqV?: number;
  logosTorneos?: LogoBib[];
}
interface DatosConexion {
  /** Guardado de cada tipo de dato: cuándo se envió (t) y si el servidor lo confirmó (ok). */
  sync: Record<string, { t: number; ok: boolean }>;
  /** Lo último que OBS confirmó haber aplicado (por tipo de dato) y cuándo. */
  ack: { s: Record<string, number>; at: number };
  /** Solo se esperan confirmaciones de cambios hechos desde que se abrió el panel. */
  desde: number;
  claves: readonly string[];
  /** Retardo de ida de los avisos a OBS. */
  red: { ultimo: number; promedio: number; peor: number; n: number } | null;
  /** Último informe de cada overlay de OBS conectado. */
  obs: Record<string, { st: any; at: number }>;
  servidores: InfoServidor[];
}
