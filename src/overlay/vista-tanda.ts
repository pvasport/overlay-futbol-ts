// Vista de la tanda comercial: arma los bloques, sigue la secuencia y reproduce videos.
// Todos los archivos del overlay comparten el mismo ámbito global (se cargan en orden en overlay.html).
// ---------- tanda comercial de entretiempo ----------
// El contenido (bloques, textos, imágenes) llega por su propio canal: una tanda por partido; se usa la del partido
// activo (la pre-visualización puede revisar la de otro: S.tanda.pid). S!.tanda dice si está al aire, el modo y el bloque.
// Qué bloque se ve se calcula con la hora (TND_plan), así OBS, la vista previa y el celular muestran lo mismo.
let T: Tanda | null = null, tOn = false, tTarget = false, tPowT = 0, tKey = '', tIdx = -1, tStart = 0, tSigs: string[] = [], tLastN = -1, tChampN = 0;
const tEl = (i: number): HTMLElement | null => document.getElementById('tb-' + i);
const tProf = () => (S && S!.tanda && S!.tanda.prof) || 'ent';   // perfil al aire: Comienzo, Entretiempo o Final
/** Datos del partido de la tanda en uso (en la pre-visualización puede ser otro que el activo). */
const tS = (): Estado | null => (S ? estadoDePartido(S!, TND_pidAire(S)) : null);
let TC: unknown = null, tPid = '';   // lo recibido por "/tanda" y el partido de la tanda en uso
function tandaSet(t: unknown) { TC = t; tandaElegir(true); }
/** Usa la tanda del partido que corresponde (si cambió el partido activo o llegó contenido nuevo). Contenido nuevo del
 *  mismo partido (cambio en caliente): el bloque al aire sigue sin reiniciarse. */
function tandaElegir(nuevo = false) {
  const pid = TND_pidAire(S); if (pid === tPid && !nuevo) return;
  const otro = pid !== tPid; tPid = pid;
  const def = (S && (S!.partidos.find(p => p.def) || S!.partidos[0])) || null;
  T = TC && pid ? TND_dePartido(TND_conjunto(TC, def ? def.id : pid), pid, tProf()) : null;
  if (otro) { tKey = ''; tIdx = -1; }
  tBuild();
}
function tBuild() {
  const box = $('tblocks'); if (!box) return;
  if (!T) { box.innerHTML = ''; tTarget = tOn = false; $('tanda').classList.add('off'); return; }
  const st = $('tanda').style, wp = $('wipe').style;
  for (const [k, v] of TND_vars(T.g)) { st.setProperty(k, v); wp.setProperty(k, v); }   // la paleta afecta a toda la tanda
  // Cambios en caliente: se conserva cada bloque que no cambió (el del aire sigue sonando sin reiniciarse); solo se
  // vuelven a armar los que cambiaron, se agregan los nuevos y se quitan los borrados. (Los bloques van uno sobre
  // otro: el orden en la página no importa; el id tb-N sigue la posición en la lista.)
  const onId = tIdx >= 0 ? (tEl(tIdx)?.dataset.id || '') : '', previos = new Map<string, HTMLElement>(), sv = tS();
  box.querySelectorAll<HTMLElement>(':scope > .blk').forEach(e => previos.set(e.dataset.id || '', e));
  tSigs = T.blocks!.map((b, i) => {
    let e = previos.get(b.id); previos.delete(b.id);
    if (!e) { e = document.createElement('div'); e.dataset.id = b.id; box.appendChild(e); }
    e.id = 'tb-' + i; e.className = 'blk k-' + b.type + (e.classList.contains('on') ? ' on' : '') + (e.classList.contains('leave') ? ' leave' : '');
    const html = TND_render(b, sv, L), firma = tHash(html);   // solo si cambia lo que se ve (no el nombre en la lista, ☑, duración)
    if (e.dataset.f !== firma) {
      e.dataset.f = firma; e.innerHTML = html; TND_fit(e);
      if (tOn && b.id === onId) tAfterEnter(e, b, (Date.now() - clockSkew - tStart) / 1000);   // el del aire: sigue donde iba
    }
    return TND_sig(b, sv, L);
  });
  previos.forEach(e => e.remove());   // borrados (si era el del aire, el seguimiento ya pasó al siguiente)
  const ni = T.blocks!.findIndex(b => b.id === onId);
  if (tOn && ni >= 0) tIdx = ni; else if (tOn) { tKey = ''; tIdx = -1; }
  tandaSync();
}
// datos del marcador global → bloques que los muestran (resumen, cortinas, franja)
function tandaSync() {
  if (!T || !S) return;
  const wm = (BibliotecaRecursos.resolver(T.g.wm, L) as string) || '', im = $('twm');   // marca de agua (lib:id → la imagen de la Biblioteca)
  if (im.getAttribute('src') !== wm) { im.src = wm; im.style.display = wm ? '' : 'none'; }
  T.blocks!.forEach((b, i) => {
    const sv = tS(), sg = TND_sig(b, sv, L); if (sg === tSigs[i]) return;
    tSigs[i] = sg; const e = tEl(i); if (!e) return;
    const html = TND_render(b, sv, L), firma = tHash(html); if (e.dataset.f === firma) return;
    e.innerHTML = html; TND_fit(e); e.dataset.f = firma;
    if (i === tIdx && tOn) tAfterEnter(e, b, (Date.now() - clockSkew - tStart) / 1000);   // (datos del marcador: sin reiniciar)
  });
  const sp = $('strip'); sp.innerHTML = TND_strip(T, S, L); TND_fit(sp, 'strip');
}
/** Huella corta de un texto (para saber si cambió lo que muestra un bloque). */
const tHash = (s: string): string => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) | 0; return s.length + ':' + h; };
/** Hora en que se abrió esta página (para saber si un bloque ya venía al aire). */
const T_CARGA = Date.now() - performance.now();
function tVideos(e: Element | null, desde = 0) { document.querySelectorAll<ElementoUI>('#tblocks .blk').forEach(x => TND_vid(x, x === e, desde)); }   // solo suena/corre el video del bloque al aire
// bloque "Campeón": muestra el banner de campeón real (franjas, título, escudos y papel picado) mientras está al aire
// automático: el ganador del marcador (y de los penales si hay empate); se actualiza si cambia el resultado mientras está al aire
let tChampK = '';
function tChampShow(b: BloqueTanda) {
  const n = TND_champN(b, S!); if (!n) { tChampHide(); return; }
  const F = TND_final(S!, L), inf = b.info || 'full', k = n + '|' + inf + '|' + (inf === 'full' ? F.txt : '') + '|' + eqS(n).name;
  if (tChampN === n && tChampK === k) return; tChampN = n; tChampK = k;
  paintChamp(n, inf === 'none' ? null : { name: eqS(n).name, line: inf === 'full' ? F.txt : '' });
}
function tChampHide() { tChampK = ''; if (!tChampN) return; tChampN = 0; if (S && S!.show.champ) { champKey = ''; renderChamp(); } else hideChamp(); }
function tAfterEnter(e: HTMLElement, b: BloqueTanda, desde?: number) {
  // si el bloque ya estaba al aire ANTES de abrir esta página (OBS se recargó a mitad), o se volvió a armar al aire
  // (cambio en caliente: desde), el video sigue donde iba; al entrar parte desde el inicio
  const ahora = Date.now() - clockSkew, p = desde == null && T && S ? TND_plan(T, S, ahora) : null;
  const yaEstaba = !!(p && p.idx >= 0 && p.start && p.start < T_CARGA - clockSkew);
  tVideos(e, desde != null ? Math.max(0, desde) : yaEstaba ? Math.max(0, (ahora - p!.start!) / 1000) : 0);
  if (b.type === 'champ') tChampShow(b); else tChampHide();
  $('tbg').classList.toggle('show', b.type !== 'avB' && b.type !== 'champ' && !TND_VTYPES.includes(b.type));   // los videos cubren toda la pantalla
  $('strip').classList.toggle('show', !!T!.g.strip && !TND_def(b.type).sinFranja);
  tLastN = -1;
}
// Audio y video juntos (redes lentas): si la tanda lanzó la música y OBS todavía la está preparando,
// la tanda espera a que suene (como máximo 1,5 s) para que imagen y sonido partan al mismo tiempo.
let tEsperaDesde = 0;
function tEsperaMusica(): boolean {
  if (typeof MUS === 'undefined' || PREVIEW || !S) return false;
  const m = S.music, c = S.tanda, run = c && (c.run || c.at);
  if (!m || !m.on || !m.byTanda || m.byTanda !== run || musPos(m, Date.now() - clockSkew).ended) { tEsperaDesde = 0; return false; }
  if (MUS.status.state !== 'loading' && MUS.status.state !== 'idle') { tEsperaDesde = 0; return false; }   // ya suena (o no puede sonar)
  if (!tEsperaDesde) tEsperaDesde = Date.now();
  if (Date.now() - tEsperaDesde > 1500) { tEsperaDesde = 0; return false; }
  return true;
}
/** El bloque al aire terminó solo (no lo cortaron a mano): el video llegó al final. */
const tTermino = (b: BloqueTanda, now: number): boolean => (now - tStart) / 1000 >= TND_secs(b) - 0.5;
/** Salida en blanco (videos que terminan en blanco): una capa blanca se desvanece sobre lo que viene. */
function tFlash() { const f = $('tflash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
function tandaUpdate() {
  if (S) tandaElegir();
  if (!S || !T) return;
  if (T._prof !== tProf()) { TND_useProf(T, tProf()); tKey = ''; tIdx = -1; tBuild(); }   // cambió el perfil al aire
  const now = Date.now() - clockSkew, p = TND_plan(T, S!, now), want = p.idx >= 0;
  if (want && !tTarget && tEsperaMusica()) return;   // audio y video juntos: la tanda entra cuando su música ya suena
  if (want !== tTarget) {   // encender / apagar con cortina (o, si el último video termina en blanco, con el blanco que se desvanece)
    const cur = !want && tOn && tIdx >= 0 ? T.blocks![tIdx] : null, blanco = !!cur && TND_finBlanco(cur) && tTermino(cur, now);
    tTarget = want;
    if (blanco) tFlash(); else { const w = $('wipe'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); }
    clearTimeout(tPowT);
    tPowT = setTimeout(() => {
      tOn = tTarget; document.querySelectorAll<ElementoUI>('#tblocks .blk').forEach(b => b.classList.remove('on', 'leave')); tVideos(null); if (!tOn) tChampHide();
      $('tanda').classList.toggle('off', !tOn); lowerSync(); perSync(); $('tbg').classList.remove('show'); $('strip').classList.remove('show'); tKey = ''; tIdx = -1;
      tandaUpdate();
    }, blanco ? 40 : 480);
    return;
  }
  if (!tOn || !want) return;
  if (p.key !== tKey) {
    // primer bloque recién encendido: lo que tardó en verse (música + cortina) corre la tanda, para que dure completo
    if (tIdx < 0 && p.primero && p.k0 && TND_ENTRADA.k !== p.k0 && !PREVIEW) { const ms = now - p.start!; if (ms > 0 && ms < 3000) { TND_ENTRADA.k = p.k0; TND_ENTRADA.ms = ms; p.start! += ms; musReport(true); } }
    const prev = tIdx >= 0 && tIdx !== p.idx ? tEl(tIdx) : null, e = tEl(p.idx), b = T.blocks![p.idx], pb = tIdx >= 0 ? T.blocks![tIdx] : null;
    if (pb && TND_finBlanco(pb) && tTermino(pb, now)) tFlash();   // el video anterior terminó en blanco: se desvanece sobre el bloque nuevo
    tKey = p.key!; tIdx = p.idx; tStart = p.start!;
    document.querySelectorAll<ElementoUI>('#tblocks .blk.on').forEach(x => { if (x !== e && x !== prev) x.classList.remove('on'); });
    const enter = () => { if (tIdx !== p.idx || !e) return; document.querySelectorAll<ElementoUI>('#tblocks .blk.on').forEach(x => { if (x !== e) x.classList.remove('on'); }); e.classList.remove('leave', 'on'); void e.offsetWidth; e.classList.add('on'); TND_fit(e); tAfterEnter(e, b); };
    if (prev && prev.classList.contains('on')) { prev.classList.remove('on'); prev.classList.add('leave'); setTimeout(() => prev.classList.remove('leave'), 460); setTimeout(enter, 260); }
    else enter();
  }
  const b = T.blocks![tIdx], e = tEl(tIdx);
  if (b && b.type === 'champ' && e && e.classList.contains('on')) tChampShow(b);   // por si cambia el marcador o los penales
  if (b && b.type === 'count' && e) {   // cuenta regresiva al inicio (minutos:segundos)
    const left = Math.max(0, TND_secs(b) - Math.floor((now - tStart) / 1000)), C = e.querySelector<ElementoUI>('.clk');
    const v = TND_mmss(left);
    if (C && C.textContent !== v) C.textContent = v;
  }
  if (b && b.type === 'close' && e) {   // cuenta regresiva según la hora (igual en todos los equipos)
    const S0 = TND_secs(b), el = (now - tStart) / 1000, n = Math.max(1, S0 - Math.floor(el)), N = e.querySelector<ElementoUI>('.n'), A = e.querySelector<ElementoUI>('.arc');
    if (N && n !== tLastN) { tLastN = n; N.textContent = String(n); N.classList.remove('tickA'); void N.offsetWidth; N.classList.add('tickA'); }
    if (A) A.style.strokeDashoffset = String(1193.8 * Math.min(1, el / S0));
  }
}
