// Puente con la interfaz en Svelte (src/ui/main.ts), que se carga antes que este código.
interface EstadoInterfaz {
  /** Pestaña abierta ('all' = todas). */
  tab: string;
  /** Secciones plegadas (false). */
  secs: Record<string, boolean>;
  [otro: string]: any;
}
declare const PVA_UI: {
  /** Estado reactivo de la interfaz: al cambiarlo, Svelte actualiza la pantalla. */
  estado: EstadoInterfaz;
  /** Guarda el estado de la interfaz en este dispositivo. */
  guardar: () => void;
  /** Dirección de la vista previa (1 = en vivo, 2 = pre-visualización). */
  ponerVista: (n: 1 | 2, url: string) => void;
  /** Entrega el contexto a las secciones en Svelte (src/panel/puente.ts). */
  conectar: (c: ContextoPanel) => void;
  /** Avisa a Svelte que el panel se redibujó (al final de paint). */
  avisar: () => void;
  /** Avisa a la sección Tanda (Svelte) que el contenido de la tanda cambió. */
  avisarTanda: () => void;
  /** Confirmación propia del panel (en lugar de confirm()). */
  confirmar: (texto: string, op?: { si?: string; no?: string; peligro?: boolean }) => Promise<boolean>;
  /** Aviso de intrusos: un cambio llegó de otro dispositivo. */
  cambioAjeno: (sub: string, dev: string, sentAt: number, guardado: boolean) => void;
  /** Pantalla de acceso y estado de la nube (src/ui/panel/acceso.svelte.ts). */
  acceso: (cambio: Partial<{ ver: boolean; cargando: boolean; usuario: string; admin: boolean; error: string; nube: string; nubeOk: boolean }>) => void;
};
