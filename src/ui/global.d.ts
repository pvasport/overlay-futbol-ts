// Puente entre la interfaz en Svelte y el código heredado (ver src/panel/puente-ui.d.ts).
import type { EstadoUI } from './estado.svelte';
declare global {
  interface Window {
    PVA_UI: {
      estado: EstadoUI;
      guardar: () => void;
      ponerVista: (n: 1 | 2, url: string) => void;
      conectar: (c: ContextoPanel) => void;
      avisar: () => void;
      avisarTanda: () => void;
      confirmar: (texto: string, op?: { si?: string; no?: string; peligro?: boolean }) => Promise<boolean>;
      cambioAjeno: (sub: string, dev: string, sentAt: number, guardado: boolean) => void;
      acceso: (c: Partial<typeof import('./panel/acceso.svelte').acceso>) => void;
    };
  }
}
export {};
