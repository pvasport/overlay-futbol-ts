// Arranque del overlay: conexión, pre-visualización, confirmaciones, música, copias en disco y ciclos.
// Todos los archivos del overlay comparten el mismo ámbito global (se cargan en orden en overlay.html).
const room = roomFromUrl();
paintLogos();
if (!room) $('nosala').classList.remove('hidden');
// Pre-visualización del panel (?pvw), como el PREVIO de un switcher de TV: el marcador y solo lo que se está por enviar
// (llega por postMessage). Al salir al aire se va de aquí: se ve en AL AIRE, sin repetir su entrada.
const PVW = new URLSearchParams(location.search).has('pvw');
let PVW_OV: Partial<EnPantalla> | null = null, LIVE_S: Estado | null = null;
let PVW_TD: TandaAlAire | null = null;   // revisión de un bloque de tanda (solo en la pre-visualización)
// la tanda solo se ve aquí con la Vista Previa encendida (PVW_TD): la que está al aire se ve en Al Aire y en OBS
const pvwMerge = (s: Estado): Estado => Object.assign({}, s, { show: Object.assign(sinGraficos(s.show), PVW_OV) }, { tanda: PVW_TD || Object.assign({}, s.tanda, { on: false }) });
if (PVW) addEventListener('message', e => {
  if (e.origin !== location.origin || e.source !== window.parent) return;   // solo el panel que contiene esta vista (seguridad)
  if (!e.data || e.data.type !== 'pvw') return;
  PVW_OV = e.data.show && Object.keys(e.data.show).length ? e.data.show : null;
  PVW_TD = e.data.tanda || null;
  if (LIVE_S) { S = pvwMerge(LIVE_S); render(true); }
});
// ===== Cortes de conexión: cuando se caen los 3 servidores a la vez (se informa al panel, última hora) =====
const NETLOG = new MonitorRed();   // cortes de conexión (cuando se caen los 3 servidores a la vez), última hora
function netNote(ok: boolean) { NETLOG.estado(ok); }
/** Algún logo cambió: se redibuja lo que los muestra. */
function logosCambiaron() { paintLogos(); if (S) perSync(); if (luClasica(S)) paintLineup(luClasica(S)); if (S) syncA3D(false, null); if (S && S!.show.holo && hgTeam) fillHolo(hgTeam); if (S) { try { syncPlayer(); } catch (e) { console.warn(e); } } }
const conn = room ? connectRoom(room, {
  onState: (s, retained) => {
    try { purgeCheck(s); } catch (e) {}
    // Biblioteca: {llaves} en los textos y videos propios para la tanda (si hay videos nuevos, OBS los baja de antemano)
    try { if (BibliotecaRecursos.sincronizarVideos(s) && !PREVIEW && (TND_MEDIA.started || TND_MEDIA.done)) TND_preload(() => musReport()); } catch (e) { console.error(e); }
    s = BibliotecaRecursos.expandirEstado(s);
    LIVE_S = s; S = PVW ? pvwMerge(s) : s; render(!retained); musApply();
  },
  onLogos: l => { L = Object.assign(l, { eq: L.eq, tor: L.tor }); logosCambiaron(); },
  // bibliotecas de logos: los equipos y el torneo heredan de aquí (cada una llega por su propio tema)
  onLogosEq: (items, _at, antigua) => { L.eq = antigua ? [] : items; logosCambiaron(); },   // biblioteca anterior a la separación: no se usa
  onLogosTor: items => { L.tor = items; logosCambiaron(); },
  onTanda: t => { try { tandaSet(t); } catch (e) { console.error('tanda:', e); } },
  onStatus: (t, ok) => { netNote(ok); if (new URLSearchParams(location.search).has('debug')) console.log('MQTT:', t); if (ok) musReport(true); },
  onApplied: (k, sentAt) => ackLater(k, sentAt)
}) : null;
if (new URLSearchParams(location.search).has('debug')) (window as Window & { __conn?: unknown }).__conn = conn;   // solo para pruebas
// ===== Confirmación al panel: "OBS aplicó este cambio" (solo el overlay de OBS, no la vista previa) =====
const ACKQ: Record<string, number> = {}; let ackT = 0;
function ackLater(k: string, sentAt: number | undefined) {
  if (!conn || new URLSearchParams(location.search).has('preview')) return;
  ACKQ[k] = Math.max(ACKQ[k] || 0, sentAt || 0);
  clearTimeout(ackT); ackT = setTimeout(() => { const a = Object.assign({}, ACKQ); for (const x in ACKQ) delete ACKQ[x]; conn.publishAck(a); }, 120);
}
// ===== Resincronización de seguridad: cada 3 minutos (y al volver la red) se piden de nuevo los datos guardados =====
if (conn) {
  setInterval(() => conn.resync(), 180000);
  addEventListener('online', () => setTimeout(() => conn.resync(), 1500));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) conn.resync(); });
}
// ===== Música de fondo: el overlay de OBS es el que suena; la vista previa del panel queda en silencio =====
const PREVIEW = new URLSearchParams(location.search).has('preview');
if (PREVIEW && new URLSearchParams(location.search).has('liviano')) TND_MEDIA.sinVideo = true;   // vista previa en un celular: sin videos (memoria)
// vista previa dentro del panel: la hora de OBS según el panel (las horas del estado vienen en la hora de OBS)
if (PREVIEW) { const sk = () => { try { const w = parent as unknown as { desfaseObs?: () => number; entradaTanda?: () => typeof TND_ENTRADA }, f = w.desfaseObs; if (f && parent !== window) { clockSkew = f(); Object.assign(TND_ENTRADA, w.entradaTanda?.()); } } catch { /* sin panel */ } }; sk(); setInterval(sk, 500); }   // (reloj y entrada de la tanda: los de OBS, vía el panel)
// la vista previa del panel no descarga ni reproduce audio (el panel tiene su propio monitor y medidor)
const MUS = MusicEngine({ visual: PREVIEW, fromStart: true, now: () => Date.now() - clockSkew, onChange: () => musReport(true) });
window.MUS = MUS;
// audio encendido y los 6 temas listos de antemano; a los 8 s se bajan los videos de la tanda a memoria (sin competir por la red)
if (!PREVIEW) { MUS.warm(); MUS.preloadAll(2500); setTimeout(fxPrecargar, 4000); setTimeout(() => TND_preload(() => musReport()), 8000); }
// ===== Copias en el disco del computador de OBS (service worker). Solo el overlay de OBS; ?nosw lo desactiva =====
const SWINFO = window.SWINFO = { mb: null, n: 0, ver: '' };
const SWOK = !PREVIEW && 'serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('swtest')) && !new URLSearchParams(location.search).has('nosw');
const swAsk = window.swAsk = m => { try { navigator.serviceWorker.controller && navigator.serviceWorker.controller.postMessage(m); } catch (e) {} };
if (SWOK) {
  navigator.serviceWorker.register('sw.js?v=' + STATE_VERSION).catch(e => console.warn('sw:', e));
  navigator.serviceWorker.addEventListener('message', e => {
    const d = e.data || {};
    if (d.type === 'swInfo') { Object.assign(SWINFO, d); musReport(true); }
    if (d.type === 'swCleared') location.reload();   // vuelve a bajar todo limpio
  });
  setTimeout(() => swAsk('info'), 15000); setInterval(() => swAsk('info'), 60000);
}
// orden del panel "Borrar archivos guardados en OBS" (Sistema → Conexión con OBS)
let pgFirst = true;   // el primer estado recibido al abrir solo se anota (una orden anterior no recarga un overlay recién abierto)
function purgeCheck(s: Partial<Estado> | null | undefined) {
  const first = pgFirst; pgFirst = false;
  const pg = s && s.sys && s.sys.purge; if (!pg || PREVIEW) return;
  const seen = +(Almacen.leerTexto('purge') || 0) || 0;
  if (pg === seen) return;
  Almacen.guardar('purge', String(pg));
  if (first || Date.now() - clockSkew - pg > 60000) return;   // orden anterior a abrir el overlay, o antigua: solo se anota
  if (SWOK && navigator.serviceWorker.controller) swAsk('clear'); else location.reload();
}
$('npEq').innerHTML = '<i></i>'.repeat(9);
/** Efecto de la botonera: audio (motor de música) y video transparente a la par, desde donde va según la hora del toque.
 *  Los dos siguen el mismo reloj: el video se corrige solo si se separa más de 0,12 s del audio, y se oculta al terminar.
 *  Una orden vieja (ya terminada) solo detiene; al reconectarse el overlay no repite nada (render: solo con "fresh"). */
const FXV: Record<string, string> = {};   // video del efecto → copia en memoria (blob:), bajada al abrir el overlay
function fxPrecargar() {
  for (const f of FX_LISTA) {
    MUS.fxCargar(f).catch(() => {});
    if (f.video && !FXV[f.video]) fetch(f.video).then(r => r.ok ? r.blob() : Promise.reject()).then(b => {
      FXV[f.video!] = URL.createObjectURL(b);
      const v = document.getElementById('fxv') as HTMLVideoElement;   // queda cargado en el reproductor: el primer toque parte al instante
      if (!v.dataset.src) { v.src = FXV[f.video!]; v.dataset.src = f.video!; v.load(); }
    }).catch(() => {});
  }
  for (const a of AMB_LISTA) fetch(a.audio).then(r => r.blob()).catch(() => {});   // ambientes: solo la copia en disco
}
let fxT = 0, fxSync = 0;
function playFx(e: Estado['fx']) {
  const f = fxDe(e.id), pos = () => fxPos(e, Date.now() - clockSkew);
  const vpos = () => Math.max(0, pos() - MUS.fxLatencia);   // el video, a la par con lo que se oye (el sonido tarda en salir)
  const v = document.getElementById('fxv') as HTMLVideoElement, caja = $('fx');
  const fin = () => { clearTimeout(fxT); clearInterval(fxSync); caja.classList.remove('show'); setTimeout(() => { if (!caja.classList.contains('show')) v.pause(); }, 300); };
  const falta = f ? e.at - (Date.now() - clockSkew) : 0;   // programado (la pirotecnia del gol parte 2 s después)
  if (f && falta > 0) { clearTimeout(fxT); fxT = setTimeout(() => { if (S!.fx.seq === e.seq) playFx(e); }, falta); return; }
  if (!f || pos() < 0) { MUS.fxParar(); fin(); return; }
  MUS.fx(f, pos()).catch(e => console.error('efecto:', e)).finally(() => {
    const p = pos(); if (p < 0 || S!.fx.seq !== e.seq) return;
    clearTimeout(fxT); clearInterval(fxSync);
    if (!f.video || TND_MEDIA.sinVideo) { fin(); return; }   // solo audio: oculta el video del efecto anterior, si lo había
    const src = FXV[f.video] || f.video; if (v.dataset.src !== f.video) { v.src = src; v.dataset.src = f.video; }
    const alDia = () => { const q = vpos(); if (pos() >= 0 && Math.abs(v.currentTime - q) > 0.08) v.currentTime = q + 0.08; };   // 0,08 s: lo que tarda en partir
    v.playbackRate = 1; v.currentTime = vpos(); caja.classList.add('show');
    v.play().then(() => { alDia(); setTimeout(alDia, 400); }, () => {});   // al partir y otra vez cuando ya corre (el arranque se atrasa)
    // el video sigue al audio con el promedio de las últimas lecturas (el reloj del video avanza a saltos): acelera o
    // frena apenas (sin cortes); solo si se separa más de 0,3 s, salta
    const ds: number[] = [];
    fxSync = setInterval(() => {
      if (pos() < 0 || v.paused) return;
      ds.push(v.currentTime - vpos()); if (ds.length > 6) ds.shift(); if (ds.length < 3) return;
      const d = ds.reduce((a, b) => a + b) / ds.length;
      if (Math.abs(d) > 0.3) { v.currentTime = vpos() + 0.1; ds.length = 0; v.playbackRate = 1; }
      else v.playbackRate = Math.max(0.9, Math.min(1.1, 1 - d));
    }, 150);
    fxT = setTimeout(fin, Math.max(0, f.dur - p - 0.25) * 1000);   // el fundido de salida (0,25 s) termina justo con el audio
  });
}
function musApply() { if (!S) return; try { MUS.fxVolumen(S!.fx ? S!.fx.vol : FX_VOL); MUS.apply(S!.music, Date.now() - clockSkew); MUS.ambiente(ambEfectivo(S!, T, Date.now() - clockSkew)); } catch (e) { console.error('música:', e); } }
let musLast = '', musLastAt = 0;
// Errores del overlay: se informan al panel (indicador de OBS y Sistema → Conexión), así el operador se entera al tiro.
let FALLO: { msg: string; at: number } | null = null;
function anotarFallo(m: unknown): void {
  const msg = String((m as Error)?.message || m || 'error desconocido').slice(0, 200);
  FALLO = { msg, at: Date.now() };
  try { musReport(true); } catch (e) { /* sin conexión aún */ }
}
addEventListener('error', e => anotarFallo(e.error || e.message));
addEventListener('unhandledrejection', e => anotarFallo(e.reason));
function musReport(force?: boolean) {   // informa al panel si el audio está sonando de verdad (solo el overlay de OBS, no la vista previa)
  if (!conn || PREVIEW) return;
  const st: { [k: string]: any; med?: InformeMedios } = { state: MUS.status.state, ctx: MUS.ctxState, track: MUS.trackId, err: MUS.status.err, pos: +MUS.position().toFixed(1), ready: MUS.ready, total: MUS_TRACKS.length,
    seq: MUS.seq, shift: MUS.shift, te: TND_ENTRADA.k ? [TND_ENTRADA.k, Math.round(TND_ENTRADA.ms)] : 0, a3: { a: TND_ENTRADA.a, l: TND_ENTRADA.l }, loadMs: MUS.status.loadMs, fx: MUS.fxId, amb: MUS.ambId, rtt: conn.rtt(), br: conn.brokers().map(b => b.connected ? 1 : 0) };
  const all = TND_mediaAll(), miss = TND_vidMiss();
  st.med = { musOk: MUS.rawIds, musDec: MUS.decIds, vidOk: all.length - miss.length, vidTot: all.length, vidMiss: miss,
    lastVid: TND_MEDIA.last, disk: SWINFO.mb, ver: SWINFO.ver, sw: SWOK,
    cuts: NETLOG.cortesHora, cutMax: NETLOG.corteMax };
  if (FALLO) st.fallo = FALLO;
  if (st.state === 'playing' && st.ctx !== 'running') st.state = 'blocked';
  if (st.state === 'blocked' && st.ctx === 'running') st.state = 'playing';
  const key = st.fx + st.amb + (st.te && st.te[0]) + st.state + st.ctx + st.track + st.err + st.ready + st.seq + JSON.stringify(st.shift) + st.br.join('') + '|' + st.med.musDec.join() + st.med.vidOk + st.med.cuts + st.med.disk + JSON.stringify(st.med.lastVid) + (FALLO ? FALLO.at : '');
  if (force || key !== musLast || Date.now() - musLastAt > 3000) { musLast = key; musLastAt = Date.now(); conn.publishMusicSt(st); }
}
function musTick() {
  if (!S) return;
  const m = S!.music || {}, P = musPos(m, Date.now() - clockSkew);
  // música lanzada por la tanda: se desvanece al final de la tanda (o al apagarla)
  const tl = musTandaLevel(m, S, T, Date.now() - clockSkew);
  MUS.setTandaLevel(tl, tl === 0 && S!.tanda && !S!.tanda.on ? Math.max(1, +m.fade || 4) : 0);
  const show = !!(m.on && m.np !== false && !P.ended && MUS.playing && tl > 0.02);   // se oculta al terminar el desvanecido de la tanda
  const np = $('np'); if (np.classList.contains('show') !== show) np.classList.toggle('show', show);
  const nm = MUS.trackId ? musTrack(MUS.trackId).name : P.t.name; if ($('npName').textContent !== nm) $('npName').textContent = nm;
  if (show) { const d = MUS.levels(), bars = $('npEq').children, t = Date.now() / 160; for (let i = 0; i < bars.length; i++) (bars[i] as HTMLElement).style.height = (10 + (d ? d[1 + i * 3] / 255 : PREVIEW ? .35 + .3 * Math.sin(t + i * 1.7) : 0) * 50) + 'px'; }
  if (m.on && P.ended && MUS.playing) musApply();   // modo completo: terminó el tema
  MUS.ambiente(ambEfectivo(S!, T, Date.now() - clockSkew));   // video del túnel con ambiente: entra justo cuando empieza
  musReport(false);
  musNivel();
}
// nivel real de lo que suena, para el medidor del panel: el pico de cada canal, 4 veces por segundo mientras hay música
// (un mensaje corto aparte del informe; al callar manda un último -99 para que el medidor baje)
let LV = [-99, -99], ALV = [-99, -99], lvAt = 0, lvOn = false, alvOn = false;
function musNivel() {
  if (!conn || PREVIEW) return;
  const mt = MUS.meter(), ma = MUS.ambMeter(), now = Date.now(), run = MUS.ctxState === 'running', on = MUS.playing && run, aOn = !!MUS.ambId && run;
  for (let k = 0; k < 2; k++) { LV[k] = Math.max(LV[k], mt[k].peak); ALV[k] = Math.max(ALV[k], ma[k].peak); }
  if (now - lvAt < 240) return;
  // música (lv) y ambiente (alv, y su nivel real ag: con la bajada del himno) 4 veces por segundo mientras suenan
  const r = (v: number[]) => v.map(x => Math.max(-99, Math.round(x * 10) / 10));
  if (on || lvOn || aOn || alvOn) conn.publishMusicSt({ lv: on ? r(LV) : [-99, -99], alv: aOn ? r(ALV) : [-99, -99], ag: Math.round(MUS.ambNivelActual * 1000) / 1000 });
  lvOn = on; alvOn = aOn; lvAt = now; LV = [-99, -99]; ALV = [-99, -99];
}
setInterval(() => { try { musTick(); } catch (e) { console.error('música:', e); } }, 120);
addEventListener('pagehide', () => { if (conn && !PREVIEW) conn.publishMusicSt({ state: 'gone' }); });   // al cerrar/recargar avisa al panel
tick();
setInterval(() => { try { tandaUpdate(); } catch (e) { console.error('tanda:', e); } }, 150);
