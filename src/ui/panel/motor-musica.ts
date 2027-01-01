// Copia local de la música en este panel, en silencio: alimenta el medidor y permite "Escuchar aquí".
// Sigue el mismo estado que el overlay de OBS, así que mide exactamente lo que suena allá.
// En celulares y tablets NO se descarga ni se decodifica el audio (cada tema ocupa ~50-90 MB de memoria y el
// navegador del teléfono recargaba la página al encender la tanda): solo se hace si se activa "Escuchar aquí".
import { ui } from '../estado.svelte';
import { panel } from './contexto.svelte';

/** Equipo con poca memoria: celular, tablet o pantalla angosta. Se decide al abrir el panel. */
export const EQUIPO_LIVIANO: boolean = (() => {
  try {
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    return innerWidth < 760 || matchMedia('(pointer: coarse)').matches || (mem !== undefined && mem <= 2);
  } catch { return false; }
})();

let motor: MotorMusica | null = null, motorVisual = false;
export function motorMusica(): MotorMusica {
  const visual = EQUIPO_LIVIANO && !ui.muMon;
  if (motor && motorVisual !== visual) { motor.cerrar(); motor = null; }   // "Escuchar aquí" cambió en un celular
  if (!motor) {
    // con la música apagada, el tema (~3 MB) solo se descarga si se escucha aquí: el medidor parte cuando suena
    motor = MusicEngine({ visual, liviano: EQUIPO_LIVIANO, muted: !ui.muMon, now: () => panel()?.ahora() ?? Date.now(), precargar: () => !!ui.muMon, onChange: temaEnPantalla });
    motorVisual = visual;
    (window as Window & { MUE?: MotorMusica }).MUE = motor;   // (las pruebas lo leen)
    const c = panel(); if (c && c.S.music) motor.apply(c.S.music, c.ahora());
  }
  return motor;
}
/** ¿El medidor está apagado para ahorrar memoria? */
export const medidorApagado = (): boolean => EQUIPO_LIVIANO && !ui.muMon;

// ---- monitoreo con la pantalla bloqueada (solo con "Escuchar aquí"; la música de la transmisión sale de OBS) ----
// iOS 16.4+: la sesión de audio "playback" (como una app de música) sigue sonando bloqueado y con el interruptor de
// silencio. Media Session: tema que suena y pausa/sigue en la pantalla bloqueada (pausar solo silencia este teléfono).
// Al volver a la página: despierta el audio y se pone al día con el estado (lo que suena en OBS).
type Nav = Navigator & { audioSession?: { type: string } };
const ms = (): MediaSession | null => ('mediaSession' in navigator ? navigator.mediaSession : null);
function temaEnPantalla(): void {
  const m = ms(); if (!m || !ui.muMon || !motor) return;
  const id = motor.trackId, t = id ? musTrack(id) : null;
  try {
    if (!t) { m.playbackState = 'none'; return; }
    if (!m.metadata || m.metadata.title !== t.name) m.metadata = new MediaMetadata({ title: t.name, artist: t.by, album: 'Monitoreo · PVA SPORT' });
    m.playbackState = motor.muted ? 'paused' : 'playing';
  } catch { /* navegador sin soporte completo */ }
}
/** Activa o desactiva el monitoreo en segundo plano (se llama al marcar "Escuchar aquí" y al abrir el panel). */
export function monitoreoFondo(on: boolean): void {
  try { const a = (navigator as Nav).audioSession; if (a) a.type = on ? 'playback' : 'auto'; } catch { /* sin sesión de audio */ }
  const m = ms(); if (!m) return;
  const oir = (v: boolean) => () => { if (!motor) return; motor.setMuted(!v); if (v) motor.despertar(); temaEnPantalla(); };
  try {
    m.setActionHandler('play', on ? oir(true) : null); m.setActionHandler('pause', on ? oir(false) : null);
    if (on) temaEnPantalla(); else { m.metadata = null; m.playbackState = 'none'; }
  } catch { /* navegador sin soporte completo */ }
}
// Al salir de Safari (otra app) iPhone deja el audio "interrumpido" o mudo aunque diga "running": al volver
// se crea uno nuevo que entra donde va OBS (los MP3 quedan guardados). Una vuelta rápida solo lo despierta.
let ocultoDesde = 0;
const alVolver = (): void => {
  if (document.hidden) { ocultoDesde = Date.now(); return; }
  const fuera = ocultoDesde ? Date.now() - ocultoDesde : 0; ocultoDesde = 0;
  if (!ui.muMon || !motor) return;
  const c = panel(); if (c) motor.apply(c.S.music || MUS_DEF(), c.ahora());
  if (fuera > 1500) motor.renovar(); else motor.despertar();
  monitoreoFondo(true);
};
document.addEventListener('visibilitychange', alVolver);
addEventListener('pageshow', e => { if ((e as PageTransitionEvent).persisted) { ocultoDesde = ocultoDesde || 1; alVolver(); } });
