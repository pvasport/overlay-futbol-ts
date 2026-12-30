// Estado, conexión y guardado seguro (cada cambio queda pendiente hasta que el servidor lo confirma).
// Las secciones del panel se unen en orden en un solo bloque al compilar (ver orden.json).
// ---- estado y conexión ----
let S = withDefaults(), L: Logos = Object.assign({}, DEFAULT_LOGOS), ready = false, online = false, LIB: Planteles = {};
/** Ya se sabe qué datos valen (llegó lo del servidor y, con cuenta, lo de la nube; o no había nada). Antes de eso no se
 *  envía ni se guarda nada: un panel recién abierto con datos incompletos (o los valores iniciales) no pisa lo guardado. */
let cargaLista = false;
// ---- guardado seguro: cada cambio queda "pendiente" en este equipo hasta que el servidor confirma que lo recibió ----
// Si se corta internet o se refresca la página, al volver gana la versión más nueva y lo pendiente se reenvía solo.
const SYNC_KEYS = ['state', 'logos', 'logoseq', 'logostor', 'rosters', 'tanda'], SYK = 'sync_' + room;
let SY = Almacen.leer<Record<string, { t: number; ok: boolean }>>(SYK) || {};
SYNC_KEYS.forEach(k => { if (!SY[k] || typeof SY[k].t !== 'number') SY[k] = { t: 0, ok: true }; });
const saveSY = () => { Almacen.guardar(SYK, SY); };
const pendingKeys = () => SYNC_KEYS.filter(k => !SY[k].ok);
/** Antes de terminar la carga: queda pendiente, pero sin ganarle a lo que llegue (se envía al terminar la carga). */
const pendienteSinPrioridad = (k: string) => { if (SY[k].ok) { SY[k] = { t: 0, ok: false }; saveSY(); } };
const markDirty = (k: string) => { if (!cargaLista) { pendienteSinPrioridad(k); return; } SY[k] = { t: marca(), ok: false }; saveSY(); paintSync(); };
/** Lo que llega solo gana si es más nuevo que lo de este equipo: lo pendiente, y también lo ya confirmado si está en la
 *  copia con que se abrió (la nube puede ir atrasada, y el servidor en vivo haber perdido los datos). */
const remoteWins = (k: string, sentAt: number) => (SY[k].ok && SY[k].t > (LOCAL0?.savedAt || 0)) || !(SY[k].t > (sentAt || 0));
function paintSync() {
  const e = document.getElementById('syncSt'); if (!e) return;
  const n = pendingKeys().length;
  const [txt, cls] = !n ? (online || !cargaLista ? ['✓ Guardado', 'sy'] : ['⚠ Sin conexión', 'sy off']) : online ? ['⏳ Guardando…', 'sy wait'] : ['⚠ Sin conexión · cambios guardados en este equipo, se enviarán al reconectar', 'sy off'];
  if (e.textContent !== txt) e.innerHTML = '<i>' + txt.replace(' ', ' </i>');   // el ícono aparte: en teléfono/iPad es un punto de color
  if (e.className !== cls) e.className = cls;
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
  commitLogosEq(true);   // se publica la biblioteca nueva (vacía) para todos
  if (items.length) toast('Logos de equipos vaciados en Recursos: sube de nuevo los logos de los equipos', true);
}
/** Revisa imágenes de la tanda y deja cada club con su nombre y logo fijos (con Mis equipos ya recibidos: si no,
 *  un equipo suyo parecería borrado). */
function revisarLogos() {
  if (!ready) return;
  tdRevisarImagenes();
  if (!(eqSeen && fijarEquipos(S, L))) return;
  lockSync();   // es una corrección de datos, no un cambio de configuración
  commit();
}
const conn = ESPERA ? null : connectRoom(room!, {
  onAjeno: (sub, dev, at, guardado) => PVA_UI.cambioAjeno(sub, dev, at, guardado),
  onState: (s, retained, at) => { ready = true; if (!remoteWins('state', at)) { resend('state'); paint(); return; } S = s; lockSync(); paint(); },
  onLogos: (l, at) => { logosVistos = true; if (!remoteWins('logos', at)) { resend('logos'); return; } L = Object.assign(l, { eq: L.eq, tor: L.tor }); revisarLogos(); paint(); },
  onLogosEq: (items, at, antigua, vacia) => {
    eqSeen = true;
    if (!remoteWins('logoseq', at)) { resend('logoseq'); return; }
    if (antigua) { borrarLogosEquiposAntiguos(items); return; }
    // una lista vacía de un servidor (recién creado o que perdió los datos) nunca borra Mis equipos: solo si los borraste tú
    if (!items.length && !vacia && (L.eq || []).length) { resend('logoseq'); return; }
    L.eq = items; saveLocal(); revisarLogos(); paint();
  },
  onLogosTor: (items, at) => { torSeen = true; if (!remoteWins('logostor', at)) { resend('logostor'); return; } L.tor = items; saveLocal(); paint(); },
  onRosters: (r, at) => { if (!remoteWins('rosters', at)) { resend('rosters'); return; } LIB = r || {}; paint(); },
  onTanda: (t, at) => {
    if (!t) return; tdSeen = true;
    if (!remoteWins('tanda', at)) {   // lo de este equipo es más nuevo: se conserva y se reenvía
      if (!TS) { const l = loadLocal(); tdCargar(l && l.tanda ? l.tanda : t); }
      resend('tanda'); return;
    }
    tdOnRemote(t);
  },
  onMusicSt: (st, from, sentAt) => { const { te, a3, pv } = (st || {}) as { te?: [string, number]; a3?: { a: number; l: number }; pv?: boolean }; if (st && !pv && notarObs(sentAt, from)) { if (te) [TND_ENTRADA.k, TND_ENTRADA.ms] = te; Object.assign(TND_ENTRADA, a3); } muOnSt(st, from); },   // (desfase con OBS, entrada de la tanda y de la formación 3D: solo las del overlay de referencia)
  onAck: (a, from) => cxOnAck(a, from),
  onCuenta: () => { ajustesSincronizar(); },
  onStatus: (t, ok) => { online = ok; $('status').textContent = t; $('status').className = 'st' + (ok ? ' ok' : ''); paintSync(); }
});
type Publicador = 'publishState' | 'publishLogos' | 'publishLogosEq' | 'publishLogosTor' | 'publishRosters' | 'publishTanda';
if (conn) for (const [k, fn] of [['state', 'publishState'], ['logos', 'publishLogos'], ['logoseq', 'publishLogosEq'], ['logostor', 'publishLogosTor'], ['rosters', 'publishRosters'], ['tanda', 'publishTanda']] as [string, Publicador][]) {
  const orig = conn[fn] as unknown as (v: unknown, done?: (err?: unknown) => void) => void;
  // pendiente hasta que un servidor confirma; su marca es la del mensaje enviado (OBS confirma con esa misma marca)
  (conn as unknown as Record<Publicador, (v: unknown) => void>)[fn] = (v: unknown) => {
    if (!cargaLista) { pendienteSinPrioridad(k); return; }   // (se envía al terminar la carga)
    const antes = SY[k], st: { t: number; ok: boolean } = SY[k] = { t: 0, ok: false };
    let alTiro = true;
    orig(v, (err?: unknown) => {
      // sin cambios que enviar (responde al tiro y sin error): queda como estaba, incluido un envío anterior aún sin confirmar
      if (alTiro && !err) { if (SY[k] === st) SY[k] = antes; return; }
      if (!err && SY[k] === st) { st.ok = true; saveSY(); } paintSync();
    });
    alTiro = false;
    if (SY[k] === st) st.t = ultimaMarca();
    saveSY(); paintSync();
  };
}
function resend(k: string) {
  if (!conn) return;
  if (k === 'state') conn.publishState(S); else if (k === 'logos') conn.publishLogos(L); else if (k === 'logoseq') { if ((L.eq || []).length || eqVaciaAProposito) conn.publishLogosEq(listaEq()); } else if (k === 'logostor') conn.publishLogosTor(L.tor || []); else if (k === 'rosters') conn.publishRosters(LIB); else if (k === 'tanda' && TS) conn.publishTanda(TS);
}
// Al reconectar (ej. el teléfono que estuvo en segundo plano): primero llega lo del servidor; lo pendiente de este
// equipo solo se reenvía si sigue siendo lo más nuevo. Si otro equipo cambió algo después, gana lo de ese equipo.
function reenviarPendiente() {
  for (const k of pendingKeys()) {
    // (t = 0: pedido durante la carga, se envía con lo que quedó; si no, solo si nadie cambió algo después)
    if (SY[k].t && conn!.marcaConocida(('/' + k) as TemaGuardado) > SY[k].t) { SY[k].ok = true; saveSY(); } else resend(k);
  }
  paintSync();
}
if (conn) conn.onConnect(() => setTimeout(() => { if (cargaLista) reenviarPendiente(); }, 1500));   // (primera conexión: lo hace el arranque)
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
if (conn) conn.onConnect(() => setTimeout(() => trasNube(arranque), 1500));
if (!conn) cargaLista = true;
else setTimeout(() => { if (!cargaLista) { cargaLista = true; paintSync(); } }, 15000);   // sin conexión: se trabaja con lo de este equipo
/** Primera carga: lo del servidor (1,5 s después de conectar) y, con cuenta, lo de la nube ya llegaron. Si faltaba algo,
 *  se usa la copia de este navegador o los valores iniciales; recién ahí se envía y se revisa lo que haga falta. */
function arranque() {
  if (!conn) return;
  const primera = !cargaLista; cargaLista = true;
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
  if (primera) { reenviarPendiente(); paint(); }   // lo pendiente de antes, y las tandas de cada partido (ya con los partidos)
}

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
/** Mis equipos. Vacía solo se envía si los borraste a propósito (borrar el último): así un panel recién abierto en
 *  otro equipo, sin nada guardado, nunca borra los de los demás. */
let eqVaciaAProposito = false;
const listaEq = (): LogoBib[] & { vacia?: boolean } => Object.assign((L.eq || []).slice(), { vacia: eqVaciaAProposito });
function commitLogosEq(aProposito?: boolean) {
  if (aProposito !== undefined) eqVaciaAProposito = aProposito && !(L.eq || []).length;
  if (conn && ((L.eq || []).length || eqVaciaAProposito)) conn.publishLogosEq(listaEq());
  saveLocal(); paint();
}
function commitLogosTor() { if (conn) conn.publishLogosTor(L.tor || []); saveLocal(); paint(); }
setInterval(() => { if (conn && online && S.clock.running) conn.tick(); }, 10000);
