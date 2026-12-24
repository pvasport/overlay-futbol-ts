// Respaldo: guardado en el navegador, descarga y carga de archivos.
// Las secciones del panel se unen en orden en un solo bloque al compilar (ver orden.json).
// ---- respaldo ----
const LKEY = () => 'bk_' + room;   // (Almacen: prefijo pva2_)
let saveT: ReturnType<typeof setTimeout> | undefined;
function saveLocal() {
  clearTimeout(saveT);
  saveT = setTimeout(saveLocalNow, 400);
}
function saveLocalNow() {
  clearTimeout(saveT);
  if (!cargaLista) return;   // (aún con datos incompletos: no pisa la copia buena)
  // la copia de la sala no repite las bibliotecas de logos: esas se guardan una sola vez para todo el navegador (abajo)
  const { logosEquipos: _e, logosEqV: _v, logosTorneos: _t, ...copia } = makeBackup();
  const ok1 = guardarLocal(LKEY(), copia);
  const ok2 = guardarLocal(BIB_EQ_LOCAL, L.eq || []) && guardarLocal('logos_torneos', L.tor || []);
  if (!(ok1 && ok2)) avisoSinEspacio();
}
/** Guarda en este navegador; si no hay espacio, borra copias de salas antiguas y reintenta. */
function guardarLocal(k: string, v: unknown): boolean {
  const txt = JSON.stringify(v);
  for (let i = 0; i < 20; i++) if (Almacen.guardar(k, txt)) return true; else if (!borrarSalaMasAntigua()) return false;
  return false;
}
/** Copias de otras salas guardadas en este navegador, de la más antigua a la más nueva. */
function salasGuardadas(): { k: string; t: number }[] {
  return Almacen.propias('bk_').filter(k => k !== LKEY())
    .map(k => ({ k, t: +(Almacen.leer<{ savedAt?: number }>(k) || {}).savedAt! || 0 }))   // (dañada: t = 0, se borra primero)
    .sort((a, b) => a.t - b.t);
}
function borrarSalaMasAntigua(): boolean { const v = salasGuardadas()[0]; if (!v) return false; Almacen.borrar(v.k); return Almacen.leerTexto(v.k) == null; }
/** Al abrir: se borran las copias de salas sin uso hace más de 60 días (se conservan siempre las 5 más recientes). */
function limpiarSalasAntiguas(): void {
  const v = salasGuardadas(), limite = Date.now() - 60 * 864e5;
  v.slice(0, Math.max(0, v.length - 5)).forEach(x => { if (x.t < limite) Almacen.borrar(x.k); });
}
limpiarSalasAntiguas();
let avisoEspacioAt = 0;
function avisoSinEspacio(): void {
  if (Date.now() - avisoEspacioAt < 60000) return; avisoEspacioAt = Date.now();
  toast('⚠ Este navegador se quedó sin espacio y no pudo guardar la copia local. Los datos siguen en los servidores; por seguridad descarga un respaldo en Sistema → Respaldo.');
}
// al refrescar, cerrar o cambiar de pestaña: se envía y se guarda todo al instante
function flushAll() {
  if (pubTimer) { clearTimeout(pubTimer); pubTimer = 0; if (conn) conn.publishState(S); }
  if (conn) conn.flush();   // el estado completo pendiente queda guardado en el servidor antes de cerrar
  if (tdPubT) { tdPublish(true); tdPubT = 0; }
  saveLocalNow(); saveSY();
}
addEventListener('pagehide', flushAll);
addEventListener('beforeunload', flushAll);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushAll(); });
function loadLocal() { return Almacen.leer<RespaldoPanel>(LKEY()); }
function makeBackup() {
  const { eq, tor, ...logos } = L;
  return { app: 'overlay-futbol', version: STATE_VERSION, savedAt: Date.now(), room, state: S, logos, logosEquipos: eq || [], logosEqV: VERSION_LOGOS_EQ, logosTorneos: tor || [], rosters: LIB, tanda: TS && TND_paraGuardar(TS) };
}
function applyBackup(data: RespaldoPanel, mergeLib?: boolean) {
  const st = withDefaults(JSON.parse(JSON.stringify(data.state)));
  // el cronómetro se restaura detenido en el tiempo que marcaba al respaldar
  if (st.clock.running) st.clock = { running: false, startedAt: 0, baseMs: st.clock.baseMs + Math.max(0, (data.savedAt || Date.now()) - st.clock.startedAt) };
  // no repetir animaciones de gol / tarjeta al restaurar
  st.goal = S.goal; st.cardEv = S.cardEv; st.subEv = S.subEv; st.fx = S.fx; st.amb = S.amb;
  S = st; lockSync();   // un respaldo cargado a propósito pasa a ser la configuración vigente
  const eq0 = L.eq, tor0 = L.tor;
  L = Object.assign({}, DEFAULT_LOGOS, data.logos || {});
  // respaldos antiguos: se conservan las bibliotecas actuales (y los logos de equipos de antes de la separación no se usan)
  L.eq = (data.logosEqV === VERSION_LOGOS_EQ && data.logosEquipos) || eq0 || []; L.tor = data.logosTorneos || tor0 || [];
  migrarLogos(S, L);
  LIB = mergeLib ? Object.assign({}, LIB, data.rosters || {}) : Object.assign({}, data.rosters || {}, LIB);
  if (data.tanda) tdCargar(JSON.parse(JSON.stringify(data.tanda)));   // (una sola tanda: respaldo de una versión anterior → la del DEFAULT)
  if (conn) { conn.publishState(S); conn.publishLogos(L); conn.publishLogosEq(L.eq || []); conn.publishLogosTor(L.tor || []); conn.publishRosters(LIB); if (TS) conn.publishTanda(TS); }
  saveLocal(); paint(); tdPaintAll();
}
// (descargar, restaurar e importar: src/ui/secciones/Respaldo.svelte)
