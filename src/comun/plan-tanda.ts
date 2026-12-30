// =====================================================================================
// PlanTanda: datos y lógica de la tanda comercial (sin nada visual): tipos de bloque, plantillas,
// perfiles, secuencia (qué bloque corresponde en cada instante), tiempos y reparto automático.
// Los datos del partido (nombres, escudos, marcador, goles, tarjetas) se heredan siempre del marcador global.
// =====================================================================================
const TND_esc = (s: unknown): string => escHtml(s);   // (seguridad: ver escHtml en modelo.ts)
const TND_br = (s: unknown): string => TND_esc(s).replace(/\n/g, '<br>');
const TND_lines = (s: unknown): string[] => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
const TND_id = (): string => 'b' + Math.random().toString(36).slice(2, 9);

const TND_block = (type: string, over?: Partial<BloqueTanda>): BloqueTanda => Object.assign({ id: TND_id(), type, on: true, label: '' }, JSON.parse(JSON.stringify(TND_def(type).base)), over || {});
// Tres perfiles de tanda: Comienzo (antes del partido), Entretiempo y Final (después del partido)
const TND_PROFS: readonly [PerfilTanda, string, string][] = [['ini', 'Comienzo', '🟢'], ['ent', 'Entretiempo', '⏸️'], ['fin', 'Final', '🏁']];
const TND_PNAME = Object.fromEntries(TND_PROFS.map(([k, n]) => [k, n])) as Record<PerfilTanda, string>;
const TND_DEFPROF = (): Record<PerfilTanda, PerfilTandaDatos> => ({
  ini: { stripT: 'PREVIA', blocks: [
    TND_block('open', { title: 'BIENVENIDOS', logo2: 'logos/pva.png', label: 'Cortina de bienvenida' }), TND_block('match'), TND_block('path'),
    TND_block('xi', { team: '1' }), TND_block('xi', { team: '2' }), TND_block('refs'),
    TND_block('pres'), TND_block('avA'), TND_block('avC'), TND_block('count'), TND_block('kickoff')] },
  ent: { stripT: 'ENTRETIEMPO', blocks: ['open', 'res', 'pres', 'avA', 'avB', 'avC', 'promo', 'tor', 'close'].map(t => TND_block(t)) },
  fin: { stripT: 'FINAL', blocks: [
    TND_block('fulltime'), TND_block('res', { head: 'RESUMEN DEL PARTIDO' }), TND_block('mvp'), TND_block('champ'),
    TND_block('avC', { small: 'AUSPICIADORES', title: 'GRACIAS POR HACER POSIBLE ESTA TRANSMISIÓN', label: 'Agradecimientos' }),
    TND_block('credits'), TND_block('promo'), TND_block('tor'), TND_block('bye')] }
});
const TND_EX = (): Tanda => ({
  g: { main: '#0E4F22', dark: '#082812', acc: '#F9DF19', wm: 'logos/pva.png', strip: true, endOff: true },
  profiles: TND_DEFPROF(),
  tpl: []
});
// T.blocks = bloques del perfil en uso (no se guarda: solo atajo)
function TND_useProf(T: Tanda, p: PerfilTanda): Tanda {
  if (!T.profiles[p]) p = 'ent';
  Object.defineProperty(T, '_prof', { value: p, writable: true, configurable: true, enumerable: false });
  if (!Object.getOwnPropertyDescriptor(T, 'blocks') || Object.getOwnPropertyDescriptor(T, 'blocks')!.enumerable)
    { delete T.blocks; Object.defineProperty(T, 'blocks', { get() { return this.profiles[this._prof].blocks; }, set(v) { this.profiles[this._prof].blocks = v; }, configurable: true, enumerable: false }); }
  return T;
}
// ── Una tanda por partido ──
/** Lo que llega por "/tanda" (conjunto, o una sola tanda de una versión anterior) como conjunto; `pid` = partido de esa tanda antigua. */
function TND_conjunto(x: unknown, pid: string): ConjuntoTandas {
  const o = x && typeof x === 'object' ? x as Partial<ConjuntoTandas> & Partial<Tanda> : null;
  if (o && o.tandas && typeof o.tandas === 'object') return { v: 2, tandas: o.tandas, tpl: Array.isArray(o.tpl) ? o.tpl : [] };
  const t = o && (o.profiles || o.blocks) ? o as Tanda : null, tpl = t && Array.isArray(t.tpl) ? t.tpl : [];
  if (t) delete (t as Partial<Tanda>).tpl;
  return { v: 2, tandas: t && pid ? { [pid]: t } : {}, tpl };
}
/** Tanda de un partido, lista para usar (completa, con las plantillas compartidas y el perfil pedido). */
function TND_dePartido(C: ConjuntoTandas, pid: string, prof: PerfilTanda): Tanda | null {
  const t = C.tandas[pid]; if (!t) return null;
  const T = TND_fix(t); C.tandas[pid] = T; T.tpl = C.tpl; return TND_useProf(T, prof);
}
/** Para enviar o guardar: sin las plantillas repetidas en cada tanda. */
const TND_paraGuardar = (C: ConjuntoTandas): ConjuntoTandas => ({ v: 2, tpl: C.tpl, tandas: Object.fromEntries(Object.entries(C.tandas).map(([k, t]) => { const { tpl: _tpl, ...r } = t; return [k, r as Tanda]; })) });
/** Partido de la tanda que se muestra: la del activo (la pre-visualización puede revisar la de otro con pid). */
const TND_pidAire = (S: Estado | null | undefined): string => (S && S.tanda && S.tanda.pid) || (S && S.partidoActivo) || '';

// Completa datos guardados con versiones anteriores (una sola tanda → perfil Entretiempo; ids, campos nuevos)
function TND_fix(T: Tanda | null | undefined): Tanda {
  if (!T || (!T.profiles && !Array.isArray(T.blocks))) T = TND_EX();
  const def = TND_DEFPROF(), prev = T._prof;
  if (!T.profiles) {   // formato anterior: la tanda existente pasa a ser el perfil Entretiempo
    const old = T.blocks; delete T.blocks;
    T.profiles = { ini: def.ini, ent: { stripT: String((T.g && T.g.stripT) || 'ENTRETIEMPO'), blocksTotal: (T.g && T.g.blocksTotal) as number | undefined, blocks: old || [] }, fin: def.fin };
  }
  T.g = Object.assign(TND_EX().g, T.g || {}); if (!Array.isArray(T.tpl)) T.tpl = [];
  const seen = new Set();
  for (const [k] of TND_PROFS) {
    const P = T.profiles[k] = Object.assign({ stripT: def[k].stripT }, T.profiles[k] || def[k]);
    P.blocks = (Array.isArray(P.blocks) ? P.blocks : def[k].blocks).filter(b => b && TND_def(b.type)).map(b => Object.assign({ id: TND_id(), on: true, label: '' }, JSON.parse(JSON.stringify(TND_def(b.type).base)), b));
    P.blocks.forEach(b => { if (seen.has(b.id)) b.id = TND_id(); seen.add(b.id); });
    P.blocks.forEach(b => { if (b.type === 'vArfa' && !TND_CLIPS[b.clip]) b.clip = 'arfa-verde'; });   // versión retirada (ARFA Azul) → Verde
  }
  return TND_useProf(T, prev || 'ent');
}
// Plantillas para nuevos bloques (contenido de muestra para reemplazar)
const TND_TPL: readonly { type: string; ic: string; desc: string; b: Partial<BloqueTanda> }[] = [
  { type: 'pres', ic: '🏆', desc: 'Auspiciador principal en tarjeta que gira', b: { lead: 'ESTE PARTIDO ES PRESENTADO POR', logo: '', icon: '⭐', name: 'NOMBRE DEL\nAUSPICIADOR', slogan: 'TU LEMA AQUÍ', info: '📍 Dirección · rubro o productos', col: '#0E4F22', icol: '#F9DF19', card: '#FFFFFF' } },
  { type: 'avA', ic: '🖼️', desc: 'Producto, oferta con precio y contacto', b: { brand: 'NOMBRE DEL NEGOCIO', img: '', icon: '🛍️', head: 'TÍTULO DE\nLA OFERTA', desc: 'Descripción del producto o servicio', pTop: 'SOLO', price: '$0.000', pBot: 'HOY', phone: '📲 +56 9 0000 0000', addr: '📍 Dirección del local', circ: '#F0A23A', tag: '#E53935', bar: '#F9DF19' } },
  { type: 'avB', ic: '📐', desc: 'Marco en L: se sigue viendo la cancha', b: { logo: '', icon: '🏪', name: 'NOMBRE DEL\nNEGOCIO', slogan: 'TU LEMA', offers: 'OFERTA 1 | -10%\nOFERTA 2 | 2x1\nOFERTA 3 | GRATIS | detalle', ticker: 'PRODUCTO 1 · PRODUCTO 2 · PRODUCTO 3 · HORARIO DE ATENCIÓN', contact: '📲 +56 9 0000 0000 · 📍 Dirección', col: '#123F8A', col2: '#0B2557' } },
  { type: 'avC', ic: '🧱', desc: 'Logos de todos los auspiciadores', b: { small: 'GRACIAS A', title: 'AUSPICIAN ESTA TRANSMISIÓN', items: [{ img: '', icon: '⭐', name: 'AUSPICIADOR 1', cat: 'RUBRO' }, { img: '', icon: '⭐', name: 'AUSPICIADOR 2', cat: 'RUBRO' }, { img: '', icon: '⭐', name: 'AUSPICIADOR 3', cat: 'RUBRO' }] } }
];
// Videos propios (1080p, sin audio, optimizados para web): duración de cada uno en segundos
const TND_CLIPS: Record<string, number> = { 'arfa-verde': 5, 'pva-negro': 5, 'pva-rojo': 5, 'pva-azul': 5, 'pva-negro-v2': 5,
  'pva-2027-logo-blanco': 6, 'pva-2027-logo-capas': 6, 'pva-2027-placa-amarilla': 6, 'pva-2027-barra-colores': 6, 'pva-2027-contorno': 6, 'pva-2027-circulo-turquesa': 6, 'pva-2027-neon': 6, 'pva-tunel': 13 };
/** Videos que terminan en blanco total: al terminar, ese blanco se desvanece sobre lo que viene (otro bloque o la transmisión), sin cortina. */
const TND_CLIPS_BLANCO: ReadonlySet<string> = new Set(['pva-tunel']);
const TND_finBlanco = (b: BloqueTanda | null | undefined): boolean => !!b && b.type === 'vPva' && TND_CLIPS_BLANCO.has(b.clip);
/** Videos de la Biblioteca: 'u_<id>' → ruta en el repositorio (videos/usuario/…). Los registra BibliotecaRecursos.sincronizarVideos. */
const TND_UCLIPS: Record<string, Url> = {};
const TND_clipSrc = (b: BloqueTanda): Url => b.type === 'vUser' ? (TND_UCLIPS[b.clip] || '') : 'videos/clips/' + (TND_CLIPS[b.clip] ? b.clip : TND_def(b.type).base.clip) + '.mp4';
// Videos de la autopromoción (720p, sin audio): se reproducen uno tras otro, en bucle
const TND_VIDEOS: readonly Url[] = ['videos/promo1.mp4', 'videos/promo2.mp4'];

const TND_media = (b: BloqueTanda): string => b.media || (b.img ? 'photo' : 'draw');

// ── Datos del partido (siempre del marcador global) ──
interface DatosEquipoTanda { name: string; abbr: string; logo: Url; score: number; yellow: number; red: number; goals: string[]; kc: [Color, Color, Color]; pens: number; hasPens: boolean }
function TND_match(S: Estado, L?: Logos | null): DatosEquipoTanda[] {
  const t = (n: Lado): Partial<Equipo> => S[('team' + n) as ClaveEquipo] || {}, logo = (n: Lado) => (typeof teamLogo === 'function' ? teamLogo(S, (L || {}) as Logos, n) : '') || '';
  const mn = (g: Gol) => (g.min == null ? '' : String(g.min)).trim().replace(/['’´"]+$/, '');   // "12'" o "12" → 12'
  const goals = (n: Lado) => (t(n).goals || []).filter(g => (g.name || '').trim() || mn(g)).map(g => `${mn(g) ? mn(g) + "' " : ''}${(g.name || '').trim()}`.trim());
  const pens = (n: Lado) => (((S.pens || {}) as Partial<Penales>)[('t' + n) as 't1' | 't2'] || []).filter(x => x === 'g').length, hasPens = (((S.pens || {}) as Partial<Penales>).t1 || []).length + (((S.pens || {}) as Partial<Penales>).t2 || []).length > 0;
  return ([1, 2] as Lado[]).map(n => ({ name: t(n).name || '', abbr: t(n).abbr || '', logo: logo(n), score: t(n).score ?? 0, yellow: t(n).yellow || 0, red: t(n).red || 0, goals: goals(n),
    kc: (p => [p.c, p.ac, p.c2] as [Color, Color, Color])(paletaDe(L, t(n).name || '', logo(n))), pens: pens(n), hasPens }));
}
// Resultado final según el marcador: los penales solo cuentan si el partido terminó empatado.
// w = ganador (1 o 2; 0 = todavía sin ganador: empate sin penales o penales igualados)
function TND_final(S: Estado, L?: Logos | null) {
  const m = TND_match(S, L), tie = m[0].score === m[1].score, pen = tie && m[0].hasPens;
  const w: 0 | 1 | 2 = !tie ? (m[0].score > m[1].score ? 1 : 2) : pen && m[0].pens !== m[1].pens ? (m[0].pens > m[1].pens ? 1 : 2) : 0;
  const txt = `${m[0].abbr || m[0].name} ${m[0].score} - ${m[1].score} ${m[1].abbr || m[1].name}` + (pen ? ` · PENALES ${m[0].pens} - ${m[1].pens}` : '');
  return { w, tie, pen, m, txt };
}
function TND_winner(S: Estado): 0 | 1 | 2 { return TND_final(S).w; }
// Equipo campeón de un bloque "Campeón" (automático = el ganador del marcador; 0 = aún no hay ganador)
const TND_champN = (b: BloqueTanda, S: Estado): 0 | 1 | 2 => b.team === 'auto' || !b.team ? TND_winner(S) : (+b.team === 2 ? 2 : 1);
const TND_dt = (t: Partial<Equipo>): string => { const st = ((t.holo || {}) as Partial<Holograma>).staff || []; const d = st.find(x => /DIRECTOR/.test(x.role || '')) || st.find(x => /TÉCNICO|ENTRENADOR/.test(x.role || '')); return d ? d.name : ''; };
// Firma de lo que cada bloque toma del marcador (para redibujar solo si cambia)
function TND_sig(b: BloqueTanda, S: Estado | null, L?: Logos | null): string {
  const f = S && TND_def(b.type).firma;
  return f ? f(b, S, TND_match(S, L), L) : '';
}

// ── Secuencia: qué bloque corresponde en un instante (igual en todos los equipos conectados) ──
// ctl = S.tanda = { on, mode:'manual'|'auto', cur:<id de bloque>, at:<ms inicio> }
// la cortina de salida dura exactamente sus segundos de cuenta regresiva; el resto, su duración
// Créditos: el texto sube a velocidad fija (px/s) y el bloque dura lo necesario para que pasen todos
const TND_RSPD: Record<string, number> = { mlenta: 55, lenta: 75, normal: 100, rapida: 140 };
function TND_roll(b: BloqueTanda) {
  const n = TND_lines(b.lines).length, dist = 1080 + 150 + n * 132;   // desde abajo hasta que sale el último crédito por arriba
  const secs = Math.round(dist / (TND_RSPD[b.speed] || TND_RSPD.lenta) * 10) / 10;
  return { dist, secs, need: Math.ceil(secs) + 1 };
}
const TND_secs = (b: BloqueTanda): number => { const f = TND_def(b.type).segs; return f ? f(b) : Math.max(2, Math.round(+(b.dur as number) || 8)); };
const TND_segDur = (b: BloqueTanda): number => TND_secs(b) * 1000;
interface PasoTanda { idx: number; ended?: boolean; start?: number; key?: string; prog?: number; elapsed?: number; total?: number; k0?: string; primero?: boolean }
/** El partido activo no lleva lo que muestra el bloque (formación, holograma, campeonato): se salta solo. */
const TND_omitido = (b: BloqueTanda, S: Estado | null | undefined): boolean => { const r = TND_def(b.type)?.req; return !!(r && S && S.partidos && !lleva(S, r)); };
/** El bloque corre en el modo automático: incluido (☑) y no omitido por el partido activo. */
const TND_corre = (b: BloqueTanda, S: Estado | null | undefined): boolean => !!b.on && !TND_omitido(b, S);
/** Qué bloque corresponde en el instante now (S.tanda dice qué tanda y desde cuándo). */
// Tanda automática al aire: se sigue por AVANCE. El ancla (S.tanda: perfil, bloque de partida y hora) solo la cambian
// las órdenes (encender, siguiente/anterior, elegir bloque, modo). Cada equipo recuerda el bloque que está al aire y la
// hora real en que empezó, y al terminar ese bloque pasa al siguiente de la lista vigente en ese momento. Así, editar
// la tanda en caliente (duraciones, ☑, agregar/borrar/mover bloques, "Mantener el total") nunca reinicia ni salta lo
// que está al aire: el bloque actual solo cambia cuándo termina, y lo de más adelante se toma cuando le toca.
interface SeguimientoTanda { id: string; pos: number; start: number; dur: number; ids: Set<string> }
const TND_SEG = new Map<string, SeguimientoTanda>();
/** Entrada de la tanda al aire: lo que tardó OBS en mostrar el primer bloque (espera de la música + cortina). Para esa
 *  tanda (k = su ancla) todo el plan se corre ese tiempo, así el primer bloque se ve completo. La mide el overlay de OBS
 *  y la avisa al panel (y a la vista previa) en su estado /musicst. */
const TND_ENTRADA = { k: '', ms: 0, a: 0, l: 0 };   // (a, l: hora y demora de la formación 3D)
/** Desde el ancla, con la lista actual (al encender, o al abrir la página con la tanda ya corriendo). */
function TND_desdeAncla(B: BloqueTanda[], S: Estado | null | undefined, i: number, start: number, now: number): { i: number; start: number } | null {
  for (let guard = 0, t = now - start; guard < 500; guard++) {
    const d = TND_segDur(B[i]); if (t < d) return { i, start };
    let j = i + 1; while (j < B.length && !TND_corre(B[j], S)) j++;
    if (j >= B.length) return null;
    t -= d; start += d; i = j;
  }
  return null;
}
function TND_plan(T: Tanda | null | undefined, S: Estado | null | undefined, now: number): PasoTanda {
  const c = S && S.tanda, P = T && c && T.profiles && T.profiles[c.prof || 'ent'];
  if (!P || !c.on || !P.blocks.length) return { idx: -1 };
  const B = P.blocks;
  let i = B.findIndex(b => b.id === c.cur); if (i < 0) i = Math.max(0, B.findIndex(b => TND_corre(b, S)));
  const ancla = c.at || now;
  if (c.mode !== 'auto') {
    const b = B[i];
    if (b.type === 'close' && T.g.endOff && now - ancla > TND_segDur(b)) return { idx: -1, ended: true };
    return { idx: i, start: ancla, key: b.id + '@' + ancla };
  }
  const k0 = (c.prof || 'ent') + '|' + c.cur + '|' + ancla + '|' + (c.run || 0) + '|' + TND_pidAire(S);
  const corr = TND_ENTRADA.k === k0 ? TND_ENTRADA.ms : 0; now -= corr;
  let m = TND_SEG.get(k0);
  if (m && !B.some(b => m!.ids.has(b.id))) m = undefined;   // (otra tanda, sin nada en común: se calcula desde el ancla)
  if (!m) {
    const r = TND_desdeAncla(B, S, i, ancla, now);
    const last = B.length - 1 - [...B].reverse().findIndex(b => TND_corre(b, S));
    if (!r && T.g.endOff) return { idx: -1, ended: true };
    const x = r || { i: Math.max(i, last), start: now - TND_segDur(B[Math.max(i, last)]) };
    m = { id: B[x.i].id, pos: x.i, start: x.start, dur: TND_segDur(B[x.i]), ids: new Set(B.map(b => b.id)) };
    if (TND_SEG.size > 6) TND_SEG.clear();
    TND_SEG.set(k0, m);
  }
  // avanza: el bloque al aire sigue con su duración vigente (si lo borraron, termina ya; si lo desmarcaron, termina igual)
  let k = B.findIndex(b => b.id === m!.id), fin = false;
  for (let guard = 0; guard < 500; guard++) {
    if (k >= 0) { m.dur = TND_segDur(B[k]); m.pos = k; }
    const d = k >= 0 ? m.dur : 0;
    if (now - m.start < d) break;
    let j = k >= 0 ? k + 1 : m.pos; while (j < B.length && !TND_corre(B[j], S)) j++;
    if (j >= B.length) { fin = true; break; }
    m.start = k >= 0 ? m.start + d : now; m.id = B[j].id; m.pos = k = j;
  }
  m.ids = new Set(B.map(b => b.id));
  if (k < 0) { k = Math.min(m.pos, B.length - 1); }   // (borrado y sin siguiente: queda en el último)
  if (fin && T.g.endOff) return { idx: -1, ended: true };
  let total = now - ancla - (now - m.start); for (let q = k, first = true; q < B.length; q++) if (first || TND_corre(B[q], S)) { total += TND_segDur(B[q]); first = false; }
  const el = now - ancla;
  return { idx: k, start: m.start + corr, key: B[k].id + '@' + m.start, k0, primero: m.start === ancla, prog: fin ? 1 : Math.max(0, Math.min(1, (now - m.start) / Math.max(1, m.dur))), elapsed: fin ? total : el, total };
}

// ── Tiempo total y reparto automático ──
const TND_fmt = (sec: number): string => { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
const TND_parseTime = (x: unknown): number => { const v = String(x || '').trim(); const m = v.match(/^(\d+)\s*[:.]\s*(\d{1,2})$/); if (m) return +m[1] * 60 + +m[2]; const n = parseFloat(v.replace(',', '.')); return isFinite(n) ? Math.round(n) : NaN; };
// Suma de los bloques incluidos (☑): bloques + cortina de salida por separado
function TND_total(T: Tanda, S?: Estado | null) {
  let blocks = 0, close = 0, count = 0, n = 0;
  (T.blocks || []).forEach(b => { if (!TND_corre(b, S)) return; n++; if (b.type === 'close') close += TND_secs(b); else if (b.type === 'count') count += TND_secs(b); else blocks += TND_secs(b); });
  return { blocks, close, count, total: blocks + close + count, n };
}
const TND_minOf = (b: BloqueTanda): number => { const n = TND_def(b.type).min || 5; return b.type === 'credits' ? Math.max(n, TND_roll(b).need) : n; };
const TND_weight = (b: BloqueTanda): number => TND_def(b.type).base.dur * (TND_def(b.type).prio || 1);
// Reparte "total" segundos entre los bloques incluidos (sin la cortina de salida y sin los que tienen candado 🔒).
// Proporcional a un peso fijo por tipo (no se acumula al repetir), respeta mínimos y suma exacto.
// Devuelve { ok, durs: {id: seg}, min, msg }
function TND_distribute(T: Tanda, total: number, S?: Estado | null): { ok: boolean; durs?: Record<string, number>; min?: number; msg?: string } {
  total = Math.round(+total);
  const TB = T.blocks || [];
  const inc = TB.filter(b => TND_corre(b, S) && b.type !== 'close' && b.type !== 'count');
  const fixedT = (b: BloqueTanda) => b.lock || TND_VTYPES.includes(b.type);   // los videos duran lo que dura el video
  const locked = inc.filter(fixedT), free = inc.filter(b => !fixedT(b));
  const fixed = locked.reduce((a, b) => a + TND_secs(b), 0);
  const minFree = free.reduce((a, b) => a + TND_minOf(b), 0);
  if (!free.length) return { ok: false, msg: 'No hay bloques para repartir: todos los incluidos tienen candado 🔒 o no hay bloques marcados ☑.' };
  if (!(total > 0)) return { ok: false, msg: 'Escribe un tiempo válido (por ejemplo 2:00).' };
  if (fixed + minFree > total) return { ok: false, min: fixed + minFree, msg: `El tiempo no alcanza: con estos bloques el mínimo es ${TND_fmt(fixed + minFree)} (para que cada animación se vea completa).` };
  let avail = total - fixed, pool = free.slice(); const out: Record<string, number> = {};
  // mínimos: el bloque que quedaría bajo su mínimo se fija en el mínimo y se vuelve a repartir el resto
  for (let guard = 0; guard < 50; guard++) {
    const W = pool.reduce((a, b) => a + TND_weight(b), 0);
    const low = pool.filter(b => avail * TND_weight(b) / W < TND_minOf(b));
    if (!low.length) { pool.forEach(b => out[b.id] = avail * TND_weight(b) / W); break; }
    low.forEach(b => { out[b.id] = TND_minOf(b); avail -= out[b.id]; }); pool = pool.filter(b => !low.includes(b));
    if (!pool.length) break;
  }
  // segundos enteros con suma exacta: la diferencia va a los de mayor fracción (prioridad a los destacados)
  const ids = Object.keys(out), floor: Record<string, number> = {}; let sum = 0;
  ids.forEach(id => { floor[id] = Math.floor(out[id] + 1e-9); sum += floor[id]; });
  let rest = total - fixed - sum;
  const byId: Record<string, BloqueTanda> = Object.fromEntries(TB.map(b => [b.id, b]));
  ids.sort((a, b) => (out[b] - floor[b]) - (out[a] - floor[a]) || (TND_def(byId[b].type).prio || 1) - (TND_def(byId[a].type).prio || 1));
  for (let k = 0; rest > 0; k = (k + 1) % ids.length) { floor[ids[k]]++; rest--; }
  return { ok: true, durs: floor };
}

