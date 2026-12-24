// =====================================================================================
// Tanda comercial (lógica de la sección; la pantalla está en secciones/Tanda.svelte y secciones/tanda/).
// TT = contenido (bloques, textos, imágenes) → canal propio "/tanda"; S.tanda = encendido, modo, bloque e inicio.
// El contenido y su envío a OBS siguen en el panel (src/panel/seccion-tanda.ts): aquí se usa por el contexto.
// =====================================================================================
import { panel, estado } from './contexto.svelte';
import { ui, guardarUI } from '../estado.svelte';

// ---- foto de la tanda: una copia por cada cambio (así Svelte nota cambios dentro de los bloques) ----
const version = $state({ n: 0 });
let foto: Tanda | null = null, fotoN = -1;
/** Lo llama el panel cada vez que la tanda cambia (envío, llegada desde otro equipo, restaurar…). */
export function avisarTanda(): void { version.n++; }
/** Tanda de solo lectura, reactiva. */
export function tandaFoto(): Tanda | null {
  const n = version.n, c = panel();
  if (!c || !c.TT) return null;
  if (fotoN !== n) {
    // "blocks" es un acceso oculto al perfil que se está viendo (TND_useProf): la copia no lo trae y se vuelve a armar
    foto = TND_useProf(structuredClone($state.snapshot(c.TT)) as Tanda, c.TT._prof || perfil()); fotoN = n;
  }
  return foto;
}
/** Tanda real (para cambiarla; después: publicar()). */
const T = (): Tanda => panel()!.TT!;
const B = (): BloqueTanda[] => T().blocks!;
export function publicar(alTiro = false): void { panel()?.publicarTanda(alTiro); }

// ---- estado de la sección ----
export const td = $state({
  ed: 0,                       // bloque en el editor
  ask: -1,                     // bloque que pide confirmación para eliminar
  sub: 'ctl' as 'ctl' | 'ed' | 'gen',
  plantillas: false,           // panel de plantillas abierto
  reparto: false,              // panel "Asignar tiempo total" abierto
  tic: 0,                      // reloj (avance, tiempos)
});
export const aviso = $state({ msg: '', btn: '', visible: false });
let avisoFn: (() => void) | undefined, avisoT: ReturnType<typeof setTimeout> | undefined;
export function avisar(msg: string, btn?: string, fn?: () => void): void {
  aviso.msg = msg; aviso.btn = btn || ''; aviso.visible = true; avisoFn = fn;
  clearTimeout(avisoT); avisoT = setTimeout(() => (aviso.visible = false), 7000);
}
export function avisoAccion(): void { aviso.visible = false; avisoFn?.(); }

// ---- perfiles: Comienzo · Entretiempo · Final ----
export const perfil = (): PerfilTanda => (['ini', 'ent', 'fin'].includes(ui.tdProf as string) ? ui.tdProf as PerfilTanda : 'ent');
export const perfilAlAire = (S: Estado): PerfilTanda => (S.tanda && S.tanda.prof) || 'ent';
/** Perfil sugerido según el período y el cronómetro del partido. */
export function sugerido(S: Estado): PerfilTanda | '' {
  const per = (S.period || '').toUpperCase();
  if (per === 'ET') return 'ent';
  if (per === 'FINAL') return 'fin';
  if (per === '1T' && !S.clock.running && clockMs(S.clock) < 1000) return 'ini';
  return '';
}
export function cambiarPerfil(k: PerfilTanda): void {
  const c = panel(); if (!c || !c.TT) return;
  ui.tdProf = k; guardarUI(); TND_useProf(c.TT, k);
  td.ed = 0; td.ask = -1; td.plantillas = false; td.reparto = false;
  try { if (c.revision()) c.revisarBloque(0); } catch { /* */ }   // la Vista Previa sigue encendida, con el primer bloque
  avisarTanda();
}

// ---- nombres y resúmenes ----
export const nombre = (b: BloqueTanda) => b.label || TND_def(b.type).name;
const unaLinea = (v: unknown) => String(v || '').replace(/\s*\n\s*/g, ' ').trim();
function textoOpcion(b: BloqueTanda, k: string): string {
  const f = TND_def(b.type).f.find(x => x[0] === k), o = f && (f[3] as [string, string][]).find(x => x[0] === (b[k] || (f[3] as [string, string][])[0][0]));
  return o ? o[1] : '';
}
export function campeonTxt(b: BloqueTanda, S: Estado | null): string {
  if (!S) return '';
  const F = TND_final(S), n = TND_champN(b, S), auto = b.team === 'auto' || !b.team;
  if (!n) return auto ? `⚠ Automático: aún sin ganador (${F.txt}${F.tie && !F.pen ? ' · empate, faltan penales' : ''}) → no se mostrará campeón` : '';
  return `🏆 ${(n === 1 ? S.team1 : S.team2).name}${auto ? ` (automático · ${F.txt})` : ' (elegido a mano)'}`;
}
/** Resumen de la configuración del bloque (se ve en la lista, bajo el nombre). Uno por tipo de bloque: el compilador avisa si falta alguno. */
export function resumen(b: BloqueTanda, S: Estado | null): string {
  const j = (...a: unknown[]) => a.map(unaLinea).filter(Boolean).join(' · '), F = S ? TND_final(S) : null;
  const tn = (n: number) => (S ? (n === 2 ? S.team2 : S.team1).name : 'Equipo ' + n), cnt = (n: number, w: string) => n + ' ' + w + (n === 1 ? '' : /[aeiou]$/.test(w) ? 's' : 'es');
  const R: Record<TipoTanda, (b: BloqueTanda) => string> = {
    open: b => j(b.title, b.sub),
    match: b => j(b.phase, b.venue, b.date, b.time),
    path: b => j(b.title, b.sub),
    kickoff: b => j(b.title, b.sub),
    xi: b => j(tn(b.team === '2' ? 2 : 1), b.title),
    refs: b => j('Árbitro: ' + (b.ref || '—'), b.a1 && 'Asist.: ' + b.a1, b.a2),
    count: b => j(TND_mmss(TND_secs(b)), b.title),
    fulltime: b => j(b.title, F && F.txt),
    res: b => j(b.head, F && F.txt),
    mvp: b => j((b.num ? '#' + b.num + ' ' : '') + (b.player || ''), tn(b.team === '2' ? 2 : 1)),
    champ: b => j(campeonTxt(b, S), (b.info || 'full') === 'full' ? '' : textoOpcion(b, 'info')),
    credits: b => j(b.title, cnt(TND_lines(b.lines).length, 'crédito'), 'velocidad ' + textoOpcion(b, 'speed').replace(/[🐢🐇]\s*/u, '').toLowerCase()),
    bye: b => j(b.title, b.ig, b.wa),
    pres: b => j(b.name, b.slogan, b.ig, b.wa),
    avA: b => j(b.brand, b.price && (b.pTop + ' ' + b.price), b.phone, b.ig, b.wa),
    avB: b => j(b.name, cnt(TND_lines(b.offers).length, 'oferta'), b.contact, b.ig, b.wa),
    avC: b => { const it = (b.items || []) as { name: string }[]; return j(cnt(it.length, 'auspiciador') + (it.length ? ': ' + it.map(x => x.name).filter(Boolean).join(', ') : '')); },
    promo: b => j(textoOpcion(b, 'media'), b.ig, b.wa),
    tor: b => { const it = (b.items || []) as { date: string; home: string; away: string }[]; return j(cnt(it.length, 'partido'), it[0] && `${it[0].date} ${it[0].home} vs ${it[0].away}`); },
    vArfa: b => j('Versión: ' + textoOpcion(b, 'clip'), 'pantalla completa, sin sonido'),
    vPva: b => j('Versión: ' + textoOpcion(b, 'clip'), 'pantalla completa, sin sonido'),
    vUser: () => '',   // (hoy sin resumen)
    close: b => j(b.title, `cuenta ${TND_secs(b)} s`),
  };
  return R[b.type as TipoTanda]?.(b) ?? '';
}

// ---- plan: qué está al aire ----
const tdC = (S: Estado): TandaAlAire => S.tanda || (S.tanda = { on: false, mode: 'manual', cur: '', at: 0, run: 0, prof: 'ent' });
const habilitados = () => { const S = panel()?.S; return B().map((b, i) => (TND_corre(b, S) ? i : -1)).filter(i => i >= 0); };
const ahora = () => panel()!.ahora();
/** Lo que está al aire (cualquier perfil). */
export const planCualquiera = (Tt: Tanda | null, S: Estado | null, t: number): PasoTanda => (Tt && S ? TND_plan(Tt, S, t) : { idx: -1 } as PasoTanda);
/** ¿La tanda que se ve es la del partido activo? (solo esa puede salir al aire) */
export const esActiva = (): boolean => { const c = panel(); return !!c && c.tandaPid === c.S.partidoActivo; };
/** Al aire en el perfil que estás viendo (de la tanda que se ve). */
export const planAqui = (Tt: Tanda | null, S: Estado | null, t: number): PasoTanda => (Tt && S && esActiva() && perfilAlAire(S) === perfil() ? TND_plan(Tt, S, t) : { idx: -1 } as PasoTanda);
/** ¿Está al aire el perfil que estás viendo? */
function alAireAqui(S: Estado, Tt: Tanda, t: number): boolean { const c = S.tanda; return esActiva() && !!c && !!c.on && !TND_plan(Tt, S, t).ended && (c.prof || 'ent') === perfil(); }

// ---- control ----
/** Con la tanda APAGADA (o al aire otro perfil), tocar un bloque es solo para revisarlo: se ve en la Pre-visualización
 *  y NO sale al aire. Recién al encender la tanda se emite en el overlay. */
export const MODO_ANTIGUO = new URLSearchParams(location.search).has('tdlegacy');   // solo para pruebas antiguas: tocar un bloque lo pone al aire
export function mostrar(i: number): void {   // al cambiar de bloque con la tanda al aire sigue la misma tanda (c.run): la música no se corta
  const c = panel(); if (!c || !c.TT) return;
  const S = c.S, b = B()[i]; if (!b) return;
  // sin la tanda al aire: solo se elige el bloque (la Vista Previa la enciende y apaga solo el botón; si está encendida, lo sigue)
  if ((!alAireAqui(S, c.TT, ahora()) && !MODO_ANTIGUO) || !esActiva()) { td.ed = i; if (c.revision()) c.revisarBloque(i); avisarTanda(); return; }
  c.terminarRevision();
  const a = tdC(S), mismo = alAireAqui(S, c.TT, ahora());
  if (mismo && !a.run) a.run = a.at; a.prof = perfil(); a.cur = b.id; a.at = ahora(); if (!mismo) { a.run = a.at; ambConTanda(S); } a.on = true; ambConTunel(c.TT, S, ahora()); c.commit();
  c.avisarSiFaltaEnOBS(null, [b]);
}
/** Botón Vista Previa: la enciende (con el bloque que se edita) o la apaga. Nunca se enciende sola. */
export function alternarVistaPrevia(): void {
  const c = panel(); if (!c || !c.TT) return;
  if (c.revision()) c.terminarRevision(); else c.revisarBloque(Math.min(td.ed, B().length - 1));
  avisarTanda();
}
export function encenderApagar(): void {
  const c = panel(); if (!c || !c.TT) return;
  if (!esActiva()) { c.toast('Solo la tanda del partido activo sale al aire'); return; }
  const S = c.S, a = tdC(S), p = planCualquiera(c.TT, S, ahora());
  c.terminarRevision();
  // apagar solo si está al aire este mismo perfil; si está al aire otro, se cambia directo a este (un toque)
  if (a.on && !p.ended && (a.prof || 'ent') === perfil()) a.on = false;
  else {
    const en = habilitados(); a.prof = perfil(); a.cur = B()[en.length ? en[0] : 0].id; a.at = a.run = ahora(); a.on = true;
    ambConTanda(S);   // Entretiempo y Final: el ambiente de estadio sale encima de la música que entra
    // música automática: entra el tema elegido para este perfil (si ya sonaba ese mismo, sigue sin reiniciar;
    // en Comienzo sigue cualquiera que ya sonara).
    // La de Entretiempo entra siempre, aunque "Música automática con la tanda" esté desactivado.
    const m = S.music || (S.music = MUS_DEF()), auto = m.auto !== false || a.prof === 'ent';
    if (auto) {
      const tr = musAuto(m, a.prof);   // (el himno no: suena solo cuando se pide)
      const sonando = m.on && !musPos(m, ahora()).ended;
      // Comienzo: si ya sonaba música (cualquier tema), sigue esa misma, sin reiniciarse
      if (!(sonando && (m.track === tr || a.prof === 'ini'))) { m.track = tr; m.seq = (m.seq || 0) + 1; m.at = ahora(); m.pos = 0; m.mode = 'loop'; c.ordenMusica(m.seq, false); }
      m.on = true; m.byTanda = a.run;
    }
    ambConTunel(c.TT, S, ahora());   // túnel de salida: el ambiente entra con su video
    c.avisarSiFaltaEnOBS(auto ? m.track : null, en.map(i => B()[i]));
  }
  c.commit();
}
export function paso(dir: number): void {
  const c = panel(); if (!c || !c.TT) return;
  const en = habilitados(); if (!en.length) return;
  const rv = c.revision(), aqui = alAireAqui(c.S, c.TT, ahora());
  const p = aqui ? planAqui(c.TT, c.S, ahora()) : { idx: rv ? rv.i : -1 };   // apagada: Anterior/Siguiente recorren la revisión
  if (p.idx < 0) { mostrar(en[dir > 0 ? 0 : en.length - 1]); return; }
  let k = en.indexOf(p.idx);
  if (k < 0) { k = dir > 0 ? en.findIndex(i => i > p.idx) : en.length - 1 - [...en].reverse().findIndex(i => i < p.idx); if (k < 0 || k >= en.length) k = dir > 0 ? 0 : en.length - 1; mostrar(en[k]); return; }
  mostrar(en[(k + dir + en.length) % en.length]);
}
export function modo(m: string): void {   // (el modo es común a los tres perfiles)
  const c = panel(); if (!c || !c.TT) return;
  const a = tdC(c.S), p = planAqui(c.TT, c.S, ahora());
  a.mode = m; if (a.on && p.idx >= 0) { if (!a.run) a.run = a.at; a.cur = B()[p.idx].id; a.at = ahora(); }
  ambConTunel(c.TT, c.S, ahora()); c.commit();
}

// ---- lista ----
/** "Mantener el total": al agregar, quitar o desmarcar bloques se vuelve a repartir el mismo tiempo. */
export function mantenerTotal(): void {
  const Tt = panel()?.TT; if (!Tt) return;
  const P = Tt.profiles[perfil()]; if (!Tt.g.keepTotal || !P.blocksTotal) return;
  const r = TND_distribute(Tt, P.blocksTotal, panel()?.S);
  if (!r.ok) { avisar('⚠ No se pudo mantener el total: ' + r.msg); return; }
  Tt.blocks!.forEach(b => { if (r.durs![b.id] != null) b.dur = r.durs![b.id]; });
}
export function moverBloque(i: number, a: number): void {
  const L = B(); if (a === i || i < 0 || a < 0 || a >= L.length) return;
  const edId = L[td.ed] && L[td.ed].id, [b] = L.splice(i, 1); L.splice(a, 0, b);
  const k = L.findIndex(x => x.id === edId); if (k >= 0) td.ed = k;
  td.ask = -1; publicar();
}
export function eliminar(i: number): void {
  const c = panel(); if (!c || !c.TT) return;
  if (B().length <= 1) { avisar('Debe quedar al menos un bloque.'); return; }
  const p = planAqui(c.TT, c.S, ahora()), estaba = p.idx === i, [rm] = B().splice(i, 1); mantenerTotal();
  if (td.ed > i || td.ed >= B().length) td.ed = Math.max(0, td.ed - 1);
  td.ask = -1; publicar(true);
  if (estaba) { const en = habilitados(), nx = en.find(k => k >= i) ?? en[0]; if (nx != null) mostrar(nx); else { tdC(c.S).on = false; c.commit(); } }
  avisar(`Se eliminó «${nombre(rm)}».`, 'Deshacer', () => { B().splice(Math.min(i, B().length), 0, rm); mantenerTotal(); td.ed = i; publicar(true); });
}
export function agregarBloque(nb: BloqueTanda): void {
  const c = panel(); if (!c || !c.TT) return;
  const p = planAqui(c.TT, c.S, ahora()), at = p.idx >= 0 ? p.idx + 1 : B().length;   // queda justo después del bloque al aire
  B().splice(at, 0, nb); td.ed = at; td.plantillas = false; mantenerTotal();
  publicar(true); td.sub = 'ed';
  avisar(`Nuevo bloque «${nombre(nb)}» agregado en la posición ${at + 1}. Complétalo aquí.`);
}

// ---- editor ----
export const leerRutaTanda = (o: any, p: string) => p.split('.').reduce((a, k) => a[k], o);
export const ponerRutaTanda = (o: any, p: string, v: unknown) => { const ks = p.split('.'), ult = ks.pop()!; ks.reduce((a, k) => a[k], o)[ult] = v; };

// ---- reparto del tiempo total ----
export const cortina = (Tt: Tanda) => Tt.blocks!.find(b => b.on && b.type === 'close');
export function repartir(total: number, cortinaSeg: number, callado = false): boolean {
  const Tt = T(), r = TND_distribute(Tt, total, panel()?.S); if (!r.ok) { if (!callado) avisar('⚠ ' + r.msg); return false; }
  const antes = Tt.blocks!.map(b => [b.id, b.dur, b.secs] as const);
  Tt.blocks!.forEach(b => { if (r.durs![b.id] != null) b.dur = r.durs![b.id]; if (b.type === 'close' && b.on && cortinaSeg) b.secs = cortinaSeg; });
  Tt.profiles[perfil()].blocksTotal = total;
  publicar();
  if (!callado) avisar(`Tiempo repartido: la tanda dura ${TND_fmt(TND_total(Tt, panel()?.S).total)}.`, 'Deshacer', () => {
    antes.forEach(([id, d, sc]) => { const b = T().blocks!.find(x => x.id === id); if (b) { b.dur = d; if (sc != null) b.secs = sc; } }); publicar(); });
  return true;
}

// ---- seguimiento: bloque al aire, revisión y apagado al terminar (igual que lo calcula el overlay) ----
let ocupado = false, iniciado = false;
export function iniciarSeguimiento(): void {
  if (iniciado) return; iniciado = true;
  setInterval(() => {
    const c = panel(); if (!c || !c.TT) return;
    td.tic++;
    const S = c.S, a = tdC(S), t = ahora(), p = c.TA ? TND_plan(c.TA, S, t) : { idx: -1 } as PasoTanda;   // (la que está al aire: la del partido activo)
    if (a.on && p.ended && !ocupado) { ocupado = true; a.on = false; c.commit(); setTimeout(() => (ocupado = false), 1500); }
    // la revisión sigue al bloque si se movió, y termina si se borró o si ese perfil sale al aire
    const rv = c.revision();
    if (rv) {
      const aqui = alAireAqui(S, c.TT, t), k = c.TT.blocks!.findIndex(x => x.id === rv.id);
      // (si ese perfil sale al aire, la Vista Previa se apaga; si se borró el bloque, pasa al más cercano)
      if (aqui || !c.TT.blocks!.length) c.terminarRevision(); else if (k < 0) c.revisarBloque(Math.min(rv.i, c.TT.blocks!.length - 1)); else if (k !== rv.i) { rv.i = k; avisarTanda(); }
    }
  }, 300);
}
export { estado };
