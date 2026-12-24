// Tanda comercial: contenido y su envío a OBS (lo usan también la sincronización, el respaldo y las paletas),
// revisión de un bloque en la pre-visualización, y el redibujo general del panel (paint).
// La sección Tanda (perfiles, control, lista, editor, reparto del tiempo y General) está en src/ui/secciones/Tanda.svelte
// y su lógica en src/ui/panel/tanda.svelte.ts. Las secciones del panel se unen en orden en un solo bloque al compilar (ver orden.json).
// TS = todas las tandas (una por partido) + plantillas compartidas → canal propio "/tanda".
// TT = la tanda que se ve en la pestaña Tanda (la de la fila abierta; si no, la del partido activo).
// S.tanda = encendido, modo, bloque e inicio → estado general (al aire va siempre la tanda del partido activo).
let TS: ConjuntoTandas | null = null, TT: Tanda | null = null, tdPid = '', tdPubT = 0, tdWarn = false;
/** Partido de la tanda que se ve (fila abierta en la pestaña Tanda). */
const tdPartido = (): string => { const id = UI.tdPartido as string; return id && S.partidos.some(p => p.id === id) ? id : S.partidoActivo; };
const tdDefault = (): Partido => S.partidos.find(p => p.def) || S.partidos[0];
/** Tanda del partido activo (la que sale al aire). */
const tdActiva = (): Tanda | null => (TS && TS.tandas[S.partidoActivo]) || null;
/** Recibe o carga el conjunto de tandas (o una sola tanda de una versión anterior: pasa a ser la del DEFAULT). */
function tdCargar(x: unknown) {
  TS = TND_conjunto(x, tdDefault().id);
  for (const k of Object.keys(TS.tandas)) TS.tandas[k] = TND_fix(TS.tandas[k]);
  tdAsegurar(); tdElegir(); tdRevisarImagenes();
}
/** Pone en TT la tanda que se ve. */
function tdElegir() {
  tdPid = tdPartido(); TT = TS && TS.tandas[tdPid] ? TND_useProf(TS.tandas[tdPid], tdProfActual()) : null;
  if (TT && TS) TT.tpl = TS.tpl;
  tdPaintAll();
}
/** Cada partido con su tanda (copia de la DEFAULT, o de la del partido duplicado) y ninguna tanda sin partido. */
function tdAsegurar(): boolean {
  if (!TS || !ready || !cargaLista) return false;   // sin los partidos aún, no se borra ni se crea ninguna tanda
  let cambio = false;
  const ids = new Set(S.partidos.map(p => p.id));
  for (const k of Object.keys(TS.tandas)) if (!ids.has(k)) { delete TS.tandas[k]; cambio = true; }
  const base = TS.tandas[tdDefault().id] || (TS.tandas[tdDefault().id] = TND_fix(TND_EX()));
  for (const p of S.partidos) if (!TS.tandas[p.id]) {
    const t = JSON.parse(JSON.stringify((p.tdDe && TS.tandas[p.tdDe]) || base)) as Tanda;
    for (const [k] of TND_PROFS) for (const b of t.profiles[k].blocks) b.id = TND_id();
    delete (t as Partial<Tanda>).tpl; TS.tandas[p.id] = TND_fix(t); cambio = true;
  }
  return cambio;
}
/** Revisa las tandas cuando cambia el estado (partidos creados o borrados, otra fila abierta, otro partido activo). */
function tdRevisar() {
  if (!TS) return;
  if (tdAsegurar()) { tdElegir(); tdPublish(); } else if (tdPid !== tdPartido() || (TT && TS.tandas[tdPid] !== TT)) tdElegir();
}
/** Perfil que se está viendo en el panel (lo elige la sección Tanda; queda guardado en este dispositivo). */
const tdProfActual = (): PerfilTanda => (['ini', 'ent', 'fin'].includes(UI.tdProf) ? UI.tdProf : 'ent');
const tdName = (b: BloqueTanda) => b.label || TND_def(b.type).name;
function tdOnRemote(t: unknown) { tdCargar(t); }
/** Avisa a la sección Tanda (Svelte) que el contenido cambió. */
function tdPaintAll() { PVA_UI.avisarTanda(); }
function tdPublish(now_?: boolean) {   // contenido de la tanda → overlay (con pausa corta para no saturar al escribir)
  clearTimeout(tdPubT);
  const go = () => {
    if (!conn || !TS) return;
    const size = JSON.stringify(TND_paraGuardar(TS)).length;
    if (size > 900000 && !tdWarn) { tdWarn = true; toast('⚠ La tanda pesa ' + Math.round(size / 1024) + ' KB: usa imágenes más livianas o quita algunas para que llegue bien a OBS.'); }
    if (size <= 900000) tdWarn = false;
    tdPubT = 0; conn.publishTanda(TS); saveLocal();
  };
  if (now_) go(); else { if (TS) { markDirty('tanda'); saveLocal(); } tdPubT = setTimeout(go, 350); }
  tdPaintAll();
}
// ── revisión: con la tanda APAGADA (o al aire otro perfil), tocar un bloque lo muestra solo en la Pre-visualización ──
let TD_REV: { i: number; id: string } | null = null;   // bloque en revisión
function tdReview(i: number) {
  const b = TT!.blocks![i]; if (!b) return;
  TD_REV = { i, id: b.id };
  const t = now(); PVW_TANDA = { on: true, mode: 'manual', cur: b.id, at: t, run: t, prof: tdProfActual(), pid: tdPid };
  pvwPush(); tdPaintAll();
}
function tdReviewEnd() { if (!TD_REV && !PVW_TANDA) return; TD_REV = null; PVW_TANDA = null; pvwPush(); tdPaintAll(); }
document.addEventListener('click', e => { if ((e.target as ElementoUI).id === 'tdRevX') tdReviewEnd(); });
function paint() {
  try { BibliotecaRecursos.sincronizarVideos(S); } catch (e) {}   // videos de la Biblioteca para la tanda
  try { tdRevisar(); } catch (e) { console.error('tandas:', e); }   // una tanda por partido
  try { lockPaint(); } catch (e) {}   // candado "Partido en curso"
  try { paintSummaries(); } catch (e) { console.error('resumen:', e); }
  PVA_UI.avisar();   // las secciones en Svelte se actualizan solas
}

// Video del túnel con ambiente: OBS enciende el ambiente justo cuando empieza; el panel lo deja guardado en el estado
// (así el mezclador lo muestra y sigue sonando hasta que algo más nuevo lo cambie, aunque se recargue OBS).
setInterval(() => {
  const TA = tdActiva(); if (!cargaLista || !TA || !S.tanda || !S.tanda.on) return;
  const e = ambEfectivo(S, TA, now());
  if (e && e !== S.amb && e.id !== (S.amb?.id || '')) { S.amb = { id: e.id, vol: e.vol, at: e.at }; commit(); }
}, 300);
