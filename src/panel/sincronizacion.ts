// Estado, conexión y guardado seguro (cada cambio queda pendiente hasta que el servidor lo confirma).
// Las secciones del panel se unen en orden en un solo bloque al compilar (ver orden.json).
// ---- estado y conexión ----
let S = withDefaults(), L: Logos = Object.assign({}, DEFAULT_LOGOS), ready = false, online = false, LIB: Planteles = {};
// ---- guardado seguro: cada cambio queda "pendiente" en este equipo hasta que el servidor confirma que lo recibió ----
// Si se corta internet o se refresca la página, al volver gana la versión más nueva y lo pendiente se reenvía solo.
const SYNC_KEYS = ['state', 'logos', 'logoseq', 'logostor', 'rosters', 'tanda'], SYK = 'sync_' + room;
let SY = Almacen.leer<Record<string, { t: number; ok: boolean }>>(SYK) || {};
SYNC_KEYS.forEach(k => { if (!SY[k] || typeof SY[k].t !== 'number') SY[k] = { t: 0, ok: true }; });
const saveSY = () => { Almacen.guardar(SYK, SY); };
const pendingKeys = () => SYNC_KEYS.filter(k => !SY[k].ok);
const markDirty = (k: string) => { SY[k] = { t: Date.now(), ok: false }; saveSY(); paintSync(); };
const remoteWins = (k: string, sentAt: number) => SY[k].ok || !(SY[k].t > (sentAt || 0));   // lo del servidor solo gana si es más nuevo que lo pendiente
function paintSync() {
  const e = document.getElementById('syncSt'); if (!e) return;
  const n = pendingKeys().length;
  const [txt, cls] = !n ? ['✓ Guardado', 'sy'] : online ? ['⏳ Guardando…', 'sy wait'] : ['⚠ Sin conexión · cambios guardados en este equipo, se enviarán al reconectar', 'sy off'];
  if (e.textContent !== txt) e.textContent = txt; if (e.className !== cls) e.className = cls;
}
// al abrir, se muestra al tiro lo último guardado en este equipo (después llega lo del servidor)
let tdSeen = false, eqSeen = false, torSeen = false, logosVistos = false;   // logosVistos: ya llegaron los logos (o el servidor no tenía)
const LOCAL0 = Almacen.leer<RespaldoPanel>('bk_' + room);   // (como loadLocal, que aún no está lista aquí)
if (LOCAL0 && LOCAL0.state) {
  S = withDefaults(JSON.parse(JSON.stringify(LOCAL0.state))); L = Object.assign({}, DEFAULT_LOGOS, LOCAL0.logos || {}); LIB = LOCAL0.rosters || {};
  L.tor = LOCAL0.logosTorneos || L.tor;   // (los logos de equipos de copias antiguas no se usan: se subieron de nuevo)
}
// bibliotecas de logos guardadas en este navegador (sirven para cualquier sala: equipos y torneos se repiten)
const bibNavegador = (k: string): LogoBib[] | null => { const v = Almacen.leer(k); return Array.isArray(v) ? v : null; };
if (!Array.isArray(L.eq)) L.eq = bibNavegador(BIB_EQ_LOCAL) || [];
if (!Array.isArray(L.tor)) L.tor = bibNavegador('logos_torneos') || [];
/** Separación de logos (v2): la biblioteca de equipos anterior se vacía en la sala (se suben de nuevo).
 *  Por precaución, lo borrado queda guardado en este navegador (pva2_logos_equipos_borrados, por sala). */
function borrarLogosEquiposAntiguos(items: LogoBib[]) {
  if (items.length) {
    const K = 'logos_equipos_borrados', o = Almacen.leer<Record<string, unknown>>(K) || {};
    o[room!] = { at: Date.now(), items }; Almacen.guardar(K, o);
  }
  L.eq = [];
  commitLogosEq();   // se publica la biblioteca nueva (vacía) para todos
  if (items.length) toast('Logos de equipos vaciados en Recursos: sube de nuevo los logos de los equipos', true);
}
/** Pasa los logos del formato antiguo a las bibliotecas (si hace falta) y lo envía todo. */
function revisarLogos() {
  if (!ready) return;
  sembrarCatalogo(); tdRevisarImagenes();
  if (!migrarLogos(S, L)) return;
  lockSync();   // es una conversión de formato, no un cambio de configuración
  commit(); commitLogos(); commitLogosEq(); commitLogosTor();
}
/** Catálogo inicial de asociaciones y equipos (datos/catalogo.json): se agrega una sola vez por sala (S.semilla).
 *  No reemplaza nada: lo que ya existe (mismo id o mismo nombre) se deja como está. */
let sembrando = false;
function sembrarCatalogo() {
  if (CATALOGO_AJENO || sembrando || (S.semilla || 0) >= 1 || typeof fetch !== 'function') return;   // (los usuarios lo reciben del administrador)
  sembrando = true;
  fetch('datos/catalogo.json').then(r => r.json()).then((c: { v: number; tor: LogoBib[]; eq: LogoBib[] }) => {
    if ((S.semilla || 0) >= c.v) return;
    const limpio = (x: LogoBib): LogoBib => {
      const o: LogoBib = { id: String(x.id).slice(0, 60), n: String(x.n).slice(0, 60), src: urlSegura(x.src) };
      if (x.a) o.a = String(x.a).slice(0, 60);
      if (x.ab) o.ab = String(x.ab).slice(0, 12);
      return o;
    };
    const agregar = (lib: LogoBib[], items: LogoBib[]) => {
      for (const x of items) if (!lib.concat(LOGOS_INCLUIDOS).some(y => y.id === x.id || normNombre(y.n) === normNombre(x.n))) lib.push(limpio(x));
    };
    agregar(L.tor = L.tor || [], c.tor || []); agregar(L.eq = L.eq || [], c.eq || []);
    S.semilla = c.v; lockSync();
    commit(); commitLogosEq(); commitLogosTor();
  }).catch(() => { sembrando = false; });
}
const conn = ESPERA ? null : connectRoom(room!, {
  onAjeno: (sub, dev, at, guardado) => PVA_UI.cambioAjeno(sub, dev, at, guardado),
  onState: (s, retained, at) => { ready = true; if (!remoteWins('state', at)) { resend('state'); paint(); return; } S = s; lockSync(); paint(); },
  onLogos: (l, at) => { logosVistos = true; if (!remoteWins('logos', at)) { resend('logos'); return; } L = Object.assign(l, { eq: L.eq, tor: L.tor }); revisarLogos(); paint(); },
  onLogosEq: (items, at, antigua) => {
    eqSeen = true; if (CATALOGO_AJENO) return;   // (llega solo de la nube)
    if (!remoteWins('logoseq', at)) { resend('logoseq'); return; }
    if (antigua) { borrarLogosEquiposAntiguos(items); return; }
    L.eq = items; saveLocal(); paint();
  },
  onLogosTor: (items, at) => { torSeen = true; if (CATALOGO_AJENO) return; if (!remoteWins('logostor', at)) { resend('logostor'); return; } L.tor = items; saveLocal(); paint(); },
  onRosters: (r, at) => { if (!remoteWins('rosters', at)) { resend('rosters'); return; } LIB = r || {}; paint(); },
  onTanda: (t, at) => {
    if (!t) return; tdSeen = true;
    if (!remoteWins('tanda', at)) {   // lo de este equipo es más nuevo: se conserva y se reenvía
      if (!TS) { const l = loadLocal(); tdCargar(l && l.tanda ? l.tanda : t); }
      resend('tanda'); return;
    }
    tdOnRemote(t);
  },
  onMusicSt: (st, from) => muOnSt(st, from),
  onAck: (a, from) => cxOnAck(a, from),
  onStatus: (t, ok) => { online = ok; $('status').textContent = t; $('status').className = 'st' + (ok ? ' ok' : ''); paintSync(); }
});
type Publicador = 'publishState' | 'publishLogos' | 'publishLogosEq' | 'publishLogosTor' | 'publishRosters' | 'publishTanda';
if (conn) for (const [k, fn] of [['state', 'publishState'], ['logos', 'publishLogos'], ['logoseq', 'publishLogosEq'], ['logostor', 'publishLogosTor'], ['rosters', 'publishRosters'], ['tanda', 'publishTanda']] as [string, Publicador][]) {
  const orig = conn[fn] as unknown as (v: unknown, done?: (err?: unknown) => void) => void;
  (conn as unknown as Record<Publicador, (v: unknown) => void>)[fn] = (v: unknown) => { const t = Date.now(); SY[k] = { t, ok: false }; saveSY(); paintSync(); orig(v, (err?: unknown) => { if (!err && SY[k].t === t) { SY[k].ok = true; saveSY(); } paintSync(); }); };
}
function resend(k: string) {
  if (!conn) return;
  if (k === 'state') conn.publishState(S); else if (k === 'logos') conn.publishLogos(L); else if (k === 'logoseq') conn.publishLogosEq(L.eq || []); else if (k === 'logostor') conn.publishLogosTor(L.tor || []); else if (k === 'rosters') conn.publishRosters(LIB); else if (k === 'tanda' && TS) conn.publishTanda(TS);
}
if (conn) conn.onConnect(() => { pendingKeys().forEach(resend); });   // al reconectar: reenvía lo pendiente
paintSync();
/** Mudanza a esta sala (Sistema → Sala y links → Mover): los datos vienen de la sala anterior. */
function tomarMudanza() {
  try {
    const m = JSON.parse(sessionStorage.getItem('pva2_mudanza') || 'null');
    if (!m || m.a !== room || !m.datos || !m.datos.state) return null;
    sessionStorage.removeItem('pva2_mudanza'); return m.datos;
  } catch (e) { return null; }
}
const MUDANZA = tomarMudanza();
if (conn) conn.onConnect(() => setTimeout(() => {
  if (MUDANZA && !ready) {
    ready = true; applyBackup(MUDANZA, true);
    toast('Todo se movió a esta sala nueva: pega en OBS el link nuevo del overlay (Sistema → Sala y links)', true);
  }
  if (!ready) {
    ready = true;
    const local = loadLocal();
    if (local && local.state) {   // el servidor no tiene datos de esta sala: se recupera la copia de este navegador
      applyBackup(local, false);
      toast('Se recuperaron los datos guardados en este navegador', true);
    } else { conn.publishState(S); conn.publishLogos(L); }   // sala nueva: valores iniciales
  }
  logosVistos = true;
  // el servidor no tenía las bibliotecas de logos de esta sala: se envían las de este equipo
  if (!eqSeen) { eqSeen = true; commitLogosEq(); }
  if (!torSeen) { torSeen = true; commitLogosTor(); }
  revisarLogos();
  if (!TS) { const local = loadLocal(); tdCargar(local && local.tanda ? local.tanda : null); tdPublish(true); }   // tandas: copia local o ejemplo
  else if (!tdSeen) tdPublish(true);   // el servidor no tenía la tanda: se envía la de este equipo
}, 1500));

let pubTimer: ReturnType<typeof setTimeout> | 0 | undefined;
function publish(now?: boolean) {
  lockGuard();   // bloqueo "Partido en curso": la configuración no cambia sin quitar el candado
  if (!conn) return;
  if (!online) toast('Sin conexión: el cambio se enviará al reconectar');
  clearTimeout(pubTimer);
  if (now) conn.publishState(S); else { markDirty('state'); pubTimer = setTimeout(() => { pubTimer = 0; conn.publishState(S); }, 250); }
  saveLocal();
}
// primero se envía al overlay y después se dibuja el panel: un error de dibujo nunca bloquea el envío
function commit() { publish(true); paint(); }
function commitLogos() { if (conn) conn.publishLogos(L); saveLocal(); paint(); }
/** Biblioteca de logos de equipos / de asociaciones y torneos: cada una por su propio tema. */
function commitLogosEq() { if (conn) conn.publishLogosEq(L.eq || []); saveLocal(); paint(); }
function commitLogosTor() { if (conn) conn.publishLogosTor(L.tor || []); saveLocal(); paint(); }
setInterval(() => { if (conn && online && S.clock.running) conn.tick(); }, 10000);
