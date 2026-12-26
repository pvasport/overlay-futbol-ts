// Hora del panel y bloqueo "Partido en curso" (se activa al iniciar el reloj: src/ui/secciones/Cronometro.svelte).
// Las secciones del panel se unen en orden en un solo bloque al compilar (ver orden.json).
// ---- cronómetro ----
const now = () => Date.now() - clockSkew;   // hora de OBS (ver notarObs)
(window as unknown as { desfaseObs: () => number }).desfaseObs = () => clockSkew;   // (para la vista previa)
(window as unknown as { entradaTanda: () => typeof TND_ENTRADA }).entradaTanda = () => TND_ENTRADA;
// (botones del cronómetro, tiempo agregado y periodo: src/ui/secciones/Cronometro.svelte)
// ---- bloqueo "Partido en curso" ----
// Con el bloqueo puesto, la configuración del partido (equipos, formaciones, holograma, textos, logos, colores)
// no cambia: Pre-partido queda deshabilitado y, por seguridad, cualquier cambio que igual se intente se deshace.
var NOLOCK = new URLSearchParams(location.search).has('nolock');   // solo para pruebas antiguas: no bloquea al iniciar el reloj
var LOCK_PERMISO = false, CFG_OK: string | undefined, CFG_SNAP: Estado | undefined;   // var: se usan antes de llegar aquí (el estado se publica al cargar)
function lockOn() { return !!(S.lock && S.lock.on); }
/** Toma la configuración actual como la vigente (después de un cambio aceptado o de recibir datos de otro equipo). */
function lockSync() { CFG_OK = Store.firma(S); CFG_SNAP = structuredClone(S); }
/** Antes de enviar el estado: si cambió la configuración con el bloqueo puesto, se deshace. */
function lockGuard() {
  if (CFG_OK === undefined) lockSync();
  if (Store.firma(S) !== CFG_OK && lockOn() && !LOCK_PERMISO) {
    Store.restaurarConfig(S, CFG_SNAP!);
    toast('🔒 Partido en curso: la configuración está bloqueada. Toca el candado para cambiarla.');
  }
  lockSync();
}
function lockSet(on: boolean, msg?: string) {
  S.lock = { on: !!on, at: Date.now() };
  LOCK_PERMISO = true; try { commit(); } finally { LOCK_PERMISO = false; }
  if (msg) toast(msg, true);
}
function lockAsk() {
  if (!lockOn()) return lockSet(true, '🔒 Configuración del partido bloqueada');
  PVA_UI.confirmar('¿Desbloquear la configuración del partido?\n\nPodrás cambiar equipos, formaciones, holograma, textos, logos y colores durante el partido. Vuelve a bloquear con el candado cuando termines.', { si: '🔓 Desbloquear', peligro: false })
    .then(si => { if (si) lockSet(false, '🔓 Pre-Live editable'); });
}
function lockPaint() {
  const on = lockOn();
  document.body.classList.toggle('locked', on);
  const b = $('lockBtn'), k = on ? '1' : '0';   // texto largo (computador) y corto "Partido" (teléfono/iPad): lo elige el CSS
  if (b && b.dataset.on !== k) { b.dataset.on = k; b.innerHTML = (on ? '🔒<span class="lk-l"> Partido en curso' : '🔓<span class="lk-l"> Pre-Live editable') + '</span><span class="lk-c"> Partido</span>'; }
}
$('lockBtn').onclick = lockAsk;
$('lockOpen').onclick = lockAsk;
