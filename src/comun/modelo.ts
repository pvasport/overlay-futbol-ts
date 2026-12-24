// =====================================================================================
// Funciones del modelo de datos (sin nada visual): salas, reloj, planteles, once titular, holograma.
// =====================================================================================

// ---------- Seguridad: todo lo que llega por la red (MQTT, respaldos) es NO confiable ----------
const ESC_HTML_SEGURO: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escapa texto para ponerlo dentro de HTML o de un atributo. */
function escHtml(v: unknown): string { return String(v ?? '').replace(/[&<>"']/g, c => ESC_HTML_SEGURO[c]); }
/** Color seguro (#rgb, #rrggbb o con transparencia); cualquier otra cosa → def. */
function colorSeguro(v: unknown, def = '#000000'): string { const s = typeof v === 'string' ? v.trim() : ''; return /^#[0-9a-f]{3,8}$/i.test(s) ? s : def; }
/** Dirección de imagen o video segura: data:image en base64, blob: o una ruta propia del sitio. Si no, ''.
 *  (Sin https: externas: una imagen de otro sitio revelaría la IP del equipo de OBS. OWASP A02) */
function urlSegura(v: unknown): string {
  if (typeof v !== 'string') return '';
  const s = v.trim();
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml|avif);base64,[a-z0-9+/=\s]+$/i.test(s)) return s.replace(/\s+/g, '');
  if (/^blob:https?:\/\/[^\s"'<>\\`]+$/i.test(s)) return s;
  if (/^[a-z0-9_][\w./%-]*(\?[\w=&.%-]*)?$/i.test(s) && !s.includes('..')) return s;   // logos/…, videos/…, icons/…
  return '';
}
/** Identificador seguro para atributos (letras, números, - y _). */
function randomRoom(): string {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  for (const b of crypto.getRandomValues(new Uint8Array(8))) s += a[b % a.length];
  return s;
}
/** Lo que un link del panel necesita para usar los mismos servidores: ?red= (y los servidores de prueba, si hay)
 *  y, si va el privado, #u=…&p=… (después de #: el navegador no lo envía a ningún servidor web). */
function paramsRed(cred: { u: string; p: string } | null): { q: string; h: string } {
  const qs = new URLSearchParams(location.search);
  let q = RED !== 'publico' ? '&red=' + RED : '';
  for (const k of ['broker', 'brokers', 'privado', 'publicos']) { const v = qs.get(k); if (v) q += '&' + k + '=' + encodeURIComponent(v); }
  const h = RED !== 'publico' && cred && cred.u ? '#u=' + encodeURIComponent(cred.u) + '&p=' + encodeURIComponent(cred.p) : '';
  return { q, h };
}
/** Identificador de este navegador (se mantiene entre visitas): cada cambio dice qué dispositivo lo hizo (OWASP A09). */
const DISPOSITIVO: string = (() => {
  let d = Almacen.leerTexto('dispositivo');
  if (!d || !/^[a-z0-9]{8}$/.test(d)) { d = randomRoom(); Almacen.guardar('dispositivo', d); }
  return d;
})();
function roomFromUrl(): string | null {
  const r = new URLSearchParams(location.search).get('sala');
  return r && /^[a-z0-9-]{4,40}$/i.test(r) ? r.toLowerCase() : null;
}
function fmtClock(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 1000));
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
}
type Objeto = Record<string, any>;
function deepMerge<T extends Objeto>(a: T, b: Objeto): T {
  const x = a as Objeto;
  for (const k in b) {
    if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && x[k] && typeof x[k] === 'object') deepMerge(x[k], b[k]);
    else x[k] = b[k];
  }
  return a;
}
/** Texto en mayúscula y sin tildes, del mismo largo que el original (para recortar por posición). */
const sinTildes = (l: string): string => [...l.toLocaleUpperCase('es-CL')].map(c => c.normalize('NFD')[0]).join('');

// ---- cuerpo técnico ----
function parseStaff(text: string): MiembroCT[] {
  const out: MiembroCT[] = [];
  (text || '').split(/\r?\n/).forEach(line => {
    const l = line.trim(); if (!l) return;
    const norm = sinTildes(l);
    let role = '', name = l;
    for (const [r, rx] of STAFF_RX) {
      const m = norm.match(rx);
      if (m && m.index !== undefined) { const lead = m[1] ? m[1].length : 0; role = r; name = l.slice(0, m.index + lead) + ' ' + l.slice(m.index + m[0].length); break; }
    }
    name = name.replace(/^[\s:\-–|,.·()]+|[\s:\-–|,.·()]+$/g, '').replace(/\s+/g, ' ').toLocaleUpperCase('es-CL');
    if (name || role) out.push({ role, name });
  });
  return out;
}
function staffText(list: MiembroCT[] | undefined): string { return (list || []).map(x => (x.role ? x.role + ': ' : '') + (x.name || '')).join('\n'); }

// ---- planteles ----
interface Token { w: string; i: number; e: number }
/** Busca una frase de posición al final (o al inicio) de la línea. Devuelve la posición y el resto sin la frase. */
function splitPos(line: string): { pos: string; rest: string } {
  const norm = sinTildes(line);
  const toks: Token[] = [...norm.matchAll(/[A-Z0-9]+/g)].map(m => ({ w: m[0], i: m.index!, e: m.index! + m[0].length }));
  const isPos = (w: string) => !!POS_MAP[w], isAny = (w: string) => isPos(w) || POS_QUAL.has(w);
  const SEP = /[-–,|/(:\t]|\s{2,}/;
  // al final: se consumen palabras de posición o complemento mientras quede un nombre delante
  let k = toks.length; while (k > 1 && isAny(toks[k - 1].w)) k--;
  while (k < toks.length && !isPos(toks[k].w)) k++;   // la frase empieza en una palabra de posición o en "centro"…
  if (k > 0 && k < toks.length && toks[k - 1] && POS_QUAL.has(toks[k - 1].w) && toks[k - 1].w === 'CENTRO') k--;
  // la frase no cruza un separador: se toma el último tramo (desde un separador) que contenga una palabra de posición
  for (let m = toks.length - 1; m > k; m--) if (SEP.test(line.slice(toks[m - 1].e, toks[m].i)) && toks.slice(m).some(t => isPos(t.w))) { k = m; break; }
  const tail = toks.slice(k);
  if (tail.length && k > 0) {
    const sep = SEP.test(line.slice(toks[k - 1].e, tail[0].i));
    const weakOnly = tail.every(t => POS_WEAK.has(t.w) || POS_QUAL.has(t.w));
    if (sep || !weakOnly) {
      const key = tail.find(t => isPos(t.w));
      if (key) return { pos: POS_MAP[key.w], rest: line.slice(0, tail[0].i).replace(/[\s\-–,|/(:·]+$/, '').trim() };
    }
  }
  // al inicio: "Delantero - 9 Juan Pérez"
  let h = 0; while (h < toks.length - 1 && isAny(toks[h].w)) h++;
  const head = toks.slice(0, h), hk = head.find(t => isPos(t.w));
  if (hk && h > 0) {
    const gap = line.slice(head[h - 1].e, toks[h].i);
    if (SEP.test(gap) || /^\d/.test(toks[h].w)) return { pos: POS_MAP[hk.w], rest: line.slice(toks[h].i).trim() };
  }
  return { pos: '', rest: line };
}
/** Lista de jugadores: una línea por jugador "10 Nombre"; la línea SUPLENTES separa titulares de suplentes. */
function parseRoster(text: string): { starters: Jugador[]; subs: Jugador[] } {
  const out = { starters: [] as Jugador[], subs: [] as Jugador[] }; let target = out.starters;
  const up = (x: string) => x.toLocaleUpperCase('es-CL');   // nombres siempre en mayúscula
  (text || '').split(/\r?\n/).forEach(line => {
    let l = line.trim(); if (!l) return;
    if (/^(suplentes|banca|reservas|---+)/i.test(l)) { target = out.subs; return; }
    // posición al final de la línea (DELANTERO, Del, Arquero, - DEF, (MC)…)
    const sp = splitPos(l), pos = sp.pos; l = sp.rest;
    if (pos) { const sp2 = splitPos(l); if (sp2.pos) l = sp2.rest; }   // "Defensa | Lateral derecho": se quitan ambas
    let m = l.match(/^(?:(?:n[°ºo]?|nro\.?|#)\s*)?(\d{1,3})(?:\s*[-–.)·:]+\s*|\s+)(.+)$/i);
    if (m) { target.push({ num: m[1], name: up(m[2].trim()), pos }); return; }
    m = l.match(/^(.+?)\s*(?:[-–,]\s*)?(?:\(\s*|#\s*|n[°º]\s*)?(\d{1,3})\s*\)?$/i);
    if (m && /\D/.test(m[1])) { target.push({ num: m[2], name: up(m[1].trim()), pos }); return; }
    target.push({ num: '', name: up(l), pos });
  });
  return out;
}

// ---- once titular (se arma a mano en el panel; la lista de texto es solo el plantel) ----
const emptySlot = (): Puesto => ({ num: '', name: '' });
/** Completa la estructura del once (datos antiguos o incompletos). Corrige en el lugar: no reemplaza objetos. */
function ensureXI<T extends { xi?: OnceTitular; subs?: Puesto[]; formation?: string }>(t: T): T {
  const e = t as T & { xi: OnceTitular; subs: Puesto[]; formation: Esquema };
  e.xi = e.xi && typeof e.xi === 'object' ? e.xi : ({} as OnceTitular);
  const fix = (a: Puesto[], i: number) => {
    const x = a[i] as unknown;
    if (!x || typeof x !== 'object') a[i] = emptySlot();
    else {
      const p = x as { num: unknown; name: unknown };
      if (typeof p.num !== 'string') p.num = p.num == null ? '' : String(p.num);
      if (typeof p.name !== 'string') p.name = p.name == null ? '' : String(p.name);
    }
  };
  XI_KEYS.forEach(k => {
    if (!Array.isArray(e.xi[k])) e.xi[k] = [];
    const a = e.xi[k]; a.length = Math.min(a.length, XI_MAX[k]);
    while (a.length < XI_MAX[k]) a.push(emptySlot());
    a.forEach((_, i) => fix(a, i));
  });
  if (!Array.isArray(e.subs)) e.subs = []; e.subs.forEach((_, i) => fix(e.subs, i));
  if (!FORMATIONS[e.formation]) e.formation = '4-3-3';
  return t;
}
/** Puestos visibles según el esquema: { gk:[...], def:[...], mid:[...], fwd:[...] } */
function xiLines(t: EquipoConfig): OnceTitular {
  ensureXI(t); const c = FORMATIONS[t.formation], out = {} as OnceTitular;
  XI_KEYS.forEach((k, i) => out[k] = t.xi[k].slice(0, c[i]));
  return out;
}
/** Cambio de esquema sin perder jugadores: 4-3-3 → 4-4-2 el 3.er delantero pasa a 4.º medio, y al revés. */
function setFormation(t: EquipoConfig, f: Esquema): void {
  ensureXI(t); if (!FORMATIONS[f] || t.formation === f) return;
  if (f === '4-4-2') { if (!t.xi.mid[3].name) { t.xi.mid[3] = t.xi.fwd[2]; t.xi.fwd[2] = emptySlot(); } }
  else { if (!t.xi.fwd[2].name) { t.xi.fwd[2] = t.xi.mid[3]; t.xi.mid[3] = emptySlot(); } }
  t.formation = f;
}

// ---- holograma ----
/** Resumen del camino a la final (se calcula a partir de los resultados cargados). */
function holoStats(path: RondaCamino[] | undefined) {
  const played = (path || []).filter(r => r.gf !== '' && r.gc !== '' && !isNaN(+r.gf) && !isNaN(+r.gc));
  const gf = played.reduce((a, r) => a + +r.gf, 0), gc = played.reduce((a, r) => a + +r.gc, 0);
  return { pj: played.length, gf, gc, dif: (gf - gc > 0 ? '+' : '') + (gf - gc), vallas: played.filter(r => +r.gc === 0).length };
}
/** Filas del holograma en orden (completa las que falten, sin repetir). */
function holoRows(S: Partial<Estado> | null | undefined): FilaHolo[] {
  const out: FilaHolo[] = [], seen = new Set<string>();
  for (const r of (S && Array.isArray(S.holoRows) ? S.holoRows : [])) if (r && HOLO_ROWS.some(h => h[0] === r.k) && !seen.has(r.k)) { seen.add(r.k); out.push({ k: r.k, on: r.on !== false }); }
  for (const [k] of HOLO_ROWS) if (!seen.has(k)) out.push({ k, on: true });
  return out;
}

// ---- logos ----
// Cada equipo lleva la referencia a su logo (team.logo = 'team1' | 'team2'): al intercambiar
// local/visita el nombre y el logo viajan juntos en un solo mensaje y nunca quedan desfasados.
function logoKey(S: Partial<Estado> | null | undefined, n: Lado): ClaveEquipo {
  const t = S && S[('team' + n) as ClaveEquipo], k = t && t.logo;
  return (k === 'team1' || k === 'team2') ? k : ('team' + n) as ClaveEquipo;
}

// ---- logos: lista global (asociaciones y sus clubes, en el código) + Mis equipos (los creados en Recursos) ----
// Un equipo no guarda su imagen: apunta a un club de la lista global o a uno de Mis equipos (logoId), y su nombre y
// abreviatura son siempre los de ahí (fijarEquipos). Solo un equipo "Otro" (sin logoId) tiene nombre escrito a mano.
/** "Los Placeres" = "LOS  PLACERES" = "los placeres" (sin tildes ni signos). */
const normNombre = (s: unknown): string => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Mis equipos: los creados en Recursos (sin asociación). Uno con el mismo nombre que un club de la lista global no cuenta. */
function misEquipos(L: Logos | null | undefined): LogoBib[] {
  return ((L && L.eq) || []).filter(x => x && x.id && !EQUIPOS_INCLUIDOS.some(g => g.id === x.id || normNombre(g.n) === normNombre(x.n)));
}
/** Equipos: los clubes de la lista global y Mis equipos (nunca sirven como logo del torneo). */
function bibEquipos(L: Logos | null | undefined): LogoBib[] { return EQUIPOS_INCLUIDOS.concat(misEquipos(L)); }
/** Asociaciones y torneos: solo los de la lista global (Quillota, Los Placeres, ARFA, Forestal…). */
function bibTorneos(_L?: Logos | null): LogoBib[] { return LOGOS_INCLUIDOS.slice(); }
/** Asociaciones que también pueden ser equipo: todas menos las marcadas "solo campeonato" (ARFA). */
function asociacionesEquipo(L: Logos | null | undefined): LogoBib[] { return bibTorneos(L).filter(x => x.solo !== 'torneo'); }
/** Logos que puede usar un equipo: primero los de equipos, después las asociaciones que también son equipo. */
function candidatosEquipo(L: Logos | null | undefined): LogoBib[] { return bibEquipos(L).concat(asociacionesEquipo(L)); }
function buscarLogoPorNombre(lib: LogoBib[], nombre: unknown): LogoBib | null {
  const k = normNombre(nombre); if (!k) return null;
  return lib.find(x => normNombre(x.n) === k || (x.alias || []).some(a => normNombre(a) === k)) || null;
}
type ModoLogo = 'elegido' | 'nombre' | 'antiguo' | 'omision';
/** Logo del equipo y de dónde sale: elegido en la biblioteca, por su nombre, formato antiguo o el de omisión. */
function logoDeEquipo(S: Partial<Estado> | null | undefined, L: Logos | null | undefined, n: Lado): { logo: LogoBib; modo: ModoLogo } {
  const t = S && S[('team' + n) as ClaveEquipo], lib = candidatosEquipo(L);
  if (t && t.logoId) { const x = lib.find(y => y.id === t.logoId); if (x) return { logo: x, modo: 'elegido' }; }
  const porNombre = t ? buscarLogoPorNombre(lib, t.name) : null; if (porNombre) return { logo: porNombre, modo: 'nombre' };
  const viejo = L && L[logoKey(S, n)]; if (typeof viejo === 'string' && viejo) return { logo: { id: '', n: '', src: viejo }, modo: 'antiguo' };
  return { logo: LOGOS_INCLUIDOS[n === 1 ? 0 : 1], modo: 'omision' };
}
function teamLogo(S: Partial<Estado> | null | undefined, L: Logos, n: Lado): Url { return srcLogo(logoDeEquipo(S, L, n).logo); }
/** Imagen de un logo de la biblioteca; si aún no tiene, un escudo con sus iniciales. */
function srcLogo(x: LogoBib): Url {
  const u = urlSegura(x.src); if (u || !x.n) return u;
  const t = sinTildes(x.ab || abreviar(x.n)).replace(/[^A-Z0-9]/g, '').slice(0, 4), f = t.length > 3 ? 26 : 32;   // (solo A-Z/0-9: btoa no acepta Ñ ni tildes, y nada de < & en el SVG)
  return 'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 4 90 16v34c0 24-17 40-40 46C27 90 10 74 10 50V16Z" fill="#33415c" stroke="#fff" stroke-width="4"/><text x="50" y="58" font-family="Arial,sans-serif" font-weight="700" font-size="${f}" fill="#fff" text-anchor="middle">${t}</text></svg>`);
}
/** Logo del torneo / asociación. */
function logoDelTorneo(S: Partial<Estado> | null | undefined, L: Logos | null | undefined): { logo: LogoBib; modo: ModoLogo } {
  const id = S && S.leagueLogoId;
  if (id) { const x = bibTorneos(L).find(y => y.id === id); if (x) return { logo: x, modo: 'elegido' }; }
  const viejo = L && L.league; if (typeof viejo === 'string' && viejo) return { logo: { id: '', n: '', src: viejo }, modo: 'antiguo' };
  return { logo: LOGOS_INCLUIDOS[2], modo: 'omision' };
}
function leagueLogo(S: Partial<Estado> | null | undefined, L: Logos | null | undefined): Url { return srcLogo(logoDelTorneo(S, L).logo); }
const idLogoNuevo = (p: 'eq' | 'tor'): string => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
/** Pasa los logos del formato antiguo a las bibliotecas (una sola vez). Devuelve true si cambió algo. */
function migrarLogos(S: Estado, L: Logos): boolean {
  let cambio = false;
  if (!Array.isArray(L.eq)) L.eq = []; if (!Array.isArray(L.tor)) L.tor = [];
  const incluido = (src: unknown) => LOGOS_INCLUIDOS.find(p => p.src === src);
  if (typeof L.team1 === 'string' || typeof L.team2 === 'string') {
    for (const n of [1, 2] as Lado[]) {
      const t = S[('team' + n) as ClaveEquipo], src = L[logoKey(S, n)];
      if (t.logoId || typeof src !== 'string' || !src) continue;
      let destino = incluido(src) || L.eq.find(x => x.src === src);
      if (!destino) { destino = { id: idLogoNuevo('eq'), n: t.name || (n === 1 ? 'Equipo local' : 'Equipo visita'), src }; L.eq.push(destino); }
      const auto = buscarLogoPorNombre(candidatosEquipo(L), t.name);
      if (!auto || auto.id !== destino.id) t.logoId = destino.id;   // si el nombre ya lo encuentra, queda automático
      cambio = true;
    }
  }
  if (typeof L.league === 'string' && L.league) {
    let destino = incluido(L.league) || L.tor.find(x => x.src === L.league);
    if (!destino) { destino = { id: idLogoNuevo('tor'), n: S.introSub || 'Torneo', src: L.league }; L.tor.push(destino); }
    if (!S.leagueLogoId && destino.id !== LOGOS_INCLUIDOS[2].id) S.leagueLogoId = destino.id;
    cambio = true;
  }
  for (const k of ['team1', 'team2', 'league'] as const) if (k in L) { delete L[k]; cambio = true; }
  // logos de la biblioteca antigua: los que ya quedaron clasificados salen; el resto espera que los clasifiques
  if (Array.isArray(L.lib) && L.lib.length) {
    const ya = new Set(L.eq.concat(L.tor).map(x => x.src).concat(LOGOS_INCLUIDOS.map(x => x.src)));
    const quedan = L.lib.filter(x => !ya.has(x.src));
    if (quedan.length !== L.lib.length) { L.lib = quedan; cambio = true; }
  }
  return cambio;
}

/** Estado completo: rellena lo que falte con los valores por omisión (datos antiguos o parciales). */
function withDefaults(s?: Partial<Estado> | null): Estado {
  const o = deepMerge(structuredClone(DEFAULT_STATE), s || {});
  ensureXI(o.team1); ensureXI(o.team2);
  // partidos: las salas anteriores pasan a tener un "Partido 1" con sus datos actuales
  o.partidos = (Array.isArray(o.partidos) ? o.partidos : []).filter(p => p && typeof p.id === 'string').map(p => Object.assign(nuevoPartido(p.id), p));
  if (!o.partidos.length) o.partidos.push(nuevoPartido());
  if (!o.partidos.some(p => p.id === o.partidoActivo)) o.partidoActivo = o.partidos[0].id;
  if (!o.partidos.some(p => p.def)) o.partidos[0].def = true;
  for (const p of o.partidos) {
    if (p.id === o.partidoActivo) delete p.datos;
    else {   // lo que pasó a ser propio de cada partido (colores, holograma, formación) parte igual que el activo
      const d = datosNuevos() as unknown as Record<string, unknown>;
      if (p.datos) for (const k of CLAVES_PARTIDO) d[k] = k in p.datos ? (p.datos as unknown as Record<string, unknown>)[k] : structuredClone((o as unknown as Record<string, unknown>)[k]);
      p.datos = d as unknown as DatosPartido; ensureXI(p.datos.team1); ensureXI(p.datos.team2);
    }
  }
  return o;
}

// ---- partidos de la jornada ----
const CLAVES_PARTIDO: readonly ClavePartido[] = ['team1', 'team2', 'leagueLogoId', 'subtitle', 'introTitle', 'introSub', 'resultTitle', 'halfTitle',
  'stadium', 'champTitle', 'champSub', 'added', 'period', 'clock', 'pens',
  'colors', 'palette', 'holoPos', 'holoStyle', 'holoRows', 'holoPlayer', 'lineupMode', 'lower'];
const MINUTOS_TIEMPO: readonly number[] = [10, 15, 20, 25, 30, 35, 40, 45];
const MINUTOS_EXTRA: readonly number[] = [10, 12, 15];
function datosNuevos(): DatosPartido {
  const d = {} as Record<string, unknown>;
  for (const k of CLAVES_PARTIDO) d[k] = structuredClone(DEFAULT_STATE[k]);
  return d as unknown as DatosPartido;
}
function nuevoPartido(id?: string): Partido {
  return { id: id || 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), min: 45, et: false, etMin: 15, pen: true };   // penales activos por omisión: así las salas anteriores no pierden la sección
}
/** El partido activo (siempre existe después de withDefaults). */
function partidoActivo(S: Pick<Estado, 'partidos' | 'partidoActivo'>): Partido {
  return (S.partidos || []).find(p => p.id === S.partidoActivo) || (S.partidos && S.partidos[0]) || nuevoPartido('p1');
}
/** Datos de un partido: los del estado si es el activo; si no, su copia guardada. */
function datosDe(S: Estado, id: string): DatosPartido | null {
  if (id === S.partidoActivo) return S;
  const p = S.partidos.find(x => x.id === id);
  return p ? (p.datos || (p.datos = datosNuevos())) : null;
}
/** Activa otro partido: guarda lo del actual en su copia y pone en el estado lo del elegido. */
function activarPartido(S: Estado, id: string): boolean {
  const act = partidoActivo(S), dest = S.partidos.find(p => p.id === id);
  if (!dest || dest.id === act.id) return false;
  const copia = {} as Record<string, unknown>, d = (dest.datos || datosNuevos()) as unknown as Record<string, unknown>;
  for (const k of CLAVES_PARTIDO) { copia[k] = structuredClone(S[k]); (S as unknown as Record<string, unknown>)[k] = structuredClone(d[k] ?? DEFAULT_STATE[k]); }
  act.datos = copia as unknown as DatosPartido; delete dest.datos;
  ensureXI(S.team1); ensureXI(S.team2);
  S.partidoActivo = dest.id;
  return true;
}
/** Nombre corto de un partido para listas: "LOCAL vs VISITA". */
function nombrePartido(d: DatosPartido): string { return (d.team1.name || 'Local') + ' vs ' + (d.team2.name || 'Visita'); }
/** Abreviatura automática: iniciales de las palabras importantes (mínimo 3 letras) o las 3 primeras letras. */
function abreviar(nombre: string): string {
  const w = sinTildes(nombre).replace(/[^A-Z0-9 ]/g, ' ').split(' ').filter(x => x && !['CD', 'CLUB', 'DE', 'DEL', 'LA', 'LAS', 'LOS', 'EL', 'Y', 'ASOC', 'FC'].includes(x));
  if (w.length < 2) return (w[0] || '').slice(0, 3);
  const i = w.map(x => x[0]).join('').slice(0, 4);   // "Tranque Vergara" → TV + E = TVE
  return i.length < 3 ? i + w[w.length - 1].slice(1, 4 - i.length) : i;
}
/** El estado visto desde otro partido (sus equipos, textos, marcador…): para mostrar su tanda. El activo: S mismo. */
function estadoDePartido(S: Estado, pid: string): Estado {
  if (!pid || pid === S.partidoActivo) return S;
  const d = datosDe(S, pid); return d ? { ...S, ...d } : S;
}
type Opcional = 'form' | 'holo' | 'camp';
/** ¿El partido activo lleva formaciones / holograma / campeonato? */
const lleva = (S: Estado, k: Opcional): boolean => partidoActivo(S)[k] !== false;
/** ¿El botón de este gráfico (Mostrar en pantalla) corresponde al partido activo? Penales, formación, holograma, campeón. */
function botonHabilitado(S: Estado, id: string): boolean {
  if (id === 'tPerRot') return (S.gente || []).some(p => p.on);   // rotación de personas: solo si hay presentes
  const k = id === 'tPens' ? 'pen' : /^tLu/.test(id) ? 'form' : /^tHg/.test(id) ? 'holo' : /^tCh/.test(id) ? 'camp' : '';
  return !k || (partidoActivo(S) as unknown as Record<string, unknown>)[k] !== false;
}
/** Elegir un equipo (o una asociación como equipo) del catálogo: pone su logo, su nombre y su abreviatura. */
// ---- overlay inferior "Lower" ----
const LOWER_DISENOS: readonly string[] = ['Barra clásica', 'Tarjeta de vidrio', 'Diagonal colores de equipo', 'Escudos grandes', 'Estilo TV (esquina)', 'Cinta con logo PVA'];
const LOWER_PIE = 'TRANSMITE PVA SPORT';
/** Lo que muestra el Lower: lo cambiado para el partido o lo heredado (c1/c2 vacíos = color automático del escudo). */
function datosLower(S: Estado) {
  const x: Partial<AjustesLower> = S.lower || {}, t = (v: unknown, def: string) => typeof v === 'string' ? v : def;
  return { d: Math.min(6, Math.max(1, Math.round(+(x.d as number)) || 1)), camp: t(x.camp, S.introTitle), div: t(x.div, S.introSub),
    n1: t(x.n1, S.team1.name), n2: t(x.n2, S.team2.name), c1: x.c1 ? colorSeguro(x.c1) : '', c2: x.c2 ? colorSeguro(x.c2) : '', pie: t(x.pie, LOWER_PIE) };
}
const COLOR_ESCUDO = new Map<string, string>();
/** Color dominante de un escudo (promedio de lo más saturado; oscurecido si es muy claro, para leer texto blanco encima).
 *  Devuelve '' mientras lo calcula y llama a listo() cuando lo tiene. */
function colorEscudo(src: string, listo: () => void): string {
  if (!src) return '';
  const c = COLOR_ESCUDO.get(src); if (c !== undefined) return c;
  COLOR_ESCUDO.set(src, '');
  const im = new Image();
  im.onload = () => {
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 24;
      const g = cv.getContext('2d')!; g.drawImage(im, 0, 0, 24, 24);
      const d = g.getImageData(0, 0, 24, 24).data, s = [0, 0, 0, 0];
      for (let i = 0; i < d.length; i += 4) {
        const mx = Math.max(d[i], d[i + 1], d[i + 2]), sat = mx ? (mx - Math.min(d[i], d[i + 1], d[i + 2])) / mx : 0;
        if (d[i + 3] < 200 || sat < .3 || mx < 40) continue;
        const k = sat * sat; s[0] += d[i] * k; s[1] += d[i + 1] * k; s[2] += d[i + 2] * k; s[3] += k;
      }
      if (!s[3]) return;
      let [r, gg, b] = s.slice(0, 3).map(v => v / s[3]);
      const luz = (.299 * r + .587 * gg + .114 * b) / 255, f = luz > .6 ? .6 / luz : 1;
      [r, gg, b] = [r, gg, b].map(v => Math.round(v * f));
      COLOR_ESCUDO.set(src, '#' + [r, gg, b].map(v => v.toString(16).padStart(2, '0')).join('')); listo();
    } catch (e) { /* imagen de otro origen: queda el color de la paleta */ }
  };
  im.src = src;
  return '';
}
// ---- overlay "Personas" (nombre y rol de quienes participan en la transmisión) ----
const PER_DISENOS: readonly string[] = ['Clásica', 'Placa con logo PVA', 'Píldora', 'Dúo (de a dos)', 'Foto grande', 'Esquina con red social'];
const PER_ROLES: readonly string[] = ['Narrador', 'Comentarista', 'Cancha', 'Producción', 'Cámara'];
const PER_MAX = 20;
/** Ajustes del overlay Personas, siempre válidos (salas antiguas: diseño 1, todo visible, 8 s). */
function ajustesPersonas(S: Estado): AjustesPersonas {
  const x: Partial<AjustesPersonas> = S.per || {};
  return { d: Math.min(6, Math.max(1, Math.round(+(x.d as number)) || 1)), foto: x.foto !== false, red: x.red !== false, nr: x.nr !== false,
    seg: [0, 5, 8, 12].includes(x.seg as number) ? x.seg as number : 8 };
}
/** Turnos en pantalla: las personas pedidas que existen, de a una (de a dos en el diseño Dúo). */
function turnosPersonas(S: Estado): Persona[][] {
  const g = Array.isArray(S.gente) ? S.gente : [], n = ajustesPersonas(S).d === 4 ? 2 : 1, t: Persona[][] = [];
  const ps = (Array.isArray(S.show.per) ? S.show.per : []).map(id => g.find(p => p && p.id === id)).filter((p): p is Persona => !!p);
  for (let i = 0; i < ps.length; i += n) t.push(ps.slice(i, i + n));
  return t;
}
/** "Juan Pérez" → "JP" (sin foto). */
const iniciales = (n: string): string => n.trim().split(/\s+/).slice(0, 2).map(w => w.charAt(0)).join('').toUpperCase();
function elegirEquipo(t: EquipoConfig, x: LogoBib): void { t.logoId = x.id; t.name = x.n; t.abbr = x.ab || abreviar(x.n); }
/** Equipos de una asociación (o los que no tienen asociación, con a = ''). */
function equiposDe(L: Logos | null | undefined, a: string): LogoBib[] { return a ? EQUIPOS_INCLUIDOS.filter(x => x.a === a) : misEquipos(L); }
/** Equipo conocido (club de la lista global, asociación o uno de Mis equipos) por su logoId; null = "Otro". */
function equipoConocido(t: Partial<EquipoConfig> | null | undefined, L: Logos | null | undefined): LogoBib | null {
  return (t && t.logoId && candidatosEquipo(L).find(x => x.id === t.logoId)) || null;
}
/** El nombre y la abreviatura de un equipo conocido son siempre los suyos. Un equipo escrito a mano cuyo nombre es el
 *  de un club (o de uno de Mis equipos) pasa a ser ese equipo. En todos los partidos. Devuelve true si cambió algo. */
function fijarEquipos(S: Estado, L: Logos | null | undefined): boolean {
  let cambio = false; const lib = bibEquipos(L);
  for (const p of S.partidos || []) {
    const d = datosDe(S, p.id); if (!d) continue;
    for (const t of [d.team1, d.team2]) {
      if (!t) continue;
      const x = equipoConocido(t, L) || (!t.logoId ? buscarLogoPorNombre(lib, t.name) : null);
      if (x) { const ab = x.ab || abreviar(x.n); if (t.logoId !== x.id || t.name !== x.n || t.abbr !== ab) { elegirEquipo(t, x); cambio = true; } }
      else if (t.logoId) { t.logoId = ''; cambio = true; }   // su equipo ya no existe: queda como "Otro" con el mismo nombre
    }
  }
  return cambio;
}

// ---- periodos y reloj del partido ----
/** Periodos del partido activo, en orden. ET = Entretiempo (también entre el 2T y el Extra Tiempo, y entre los dos Extra Tiempos). */
function periodosDe(S: Estado): [string, string][] {
  const p = partidoActivo(S), r: [string, string][] = [['1T', '1T'], ['ET', 'Entretiempo'], ['2T', '2T']];
  if (p.et) r.push(['TE1', 'Extra Tiempo 1'], ['TE2', 'Extra Tiempo 2']);
  if (p.pen) r.push(['PEN', 'Penales']);
  r.push(['FINAL', 'Final']);
  return r;
}
/** Tiempo que se juega en un periodo: desde qué minuto y cuánto dura. null en Entretiempo, Penales y Final. */
function tramo(S: Estado, per: string = S.period): { ini: number; dur: number } | null {
  const p = partidoActivo(S), m = p.min, e = p.etMin;
  return per === '1T' ? { ini: 0, dur: m } : per === '2T' ? { ini: m, dur: m } : per === 'TE1' ? { ini: 2 * m, dur: e } : per === 'TE2' ? { ini: 2 * m + e, dur: e } : null;
}
/** Lo que muestra el reloj: al terminar el tiempo se congela y, si nadie puso el descuento a mano, corre "+mm:ss". */
function relojVisible(S: Estado): { txt: string; desc: string } {
  const ms = clockMs(S.clock), t = tramo(S);
  if (!t || ms <= (t.ini + t.dur) * 60000) return { txt: fmtClock(ms), desc: '' };
  const fin = (t.ini + t.dur) * 60000;
  return { txt: fmtClock(fin), desc: S.added > 0 ? '' : '+' + fmtClock(ms - fin) };
}
/** Minuto de juego para un gol: "23", o "45+2" en el descuento. */
function minutoDeJuego(S: Estado): string {
  const ms = clockMs(S.clock), t = tramo(S);
  if (t && ms > (t.ini + t.dur) * 60000) return (t.ini + t.dur) + '+' + Math.max(1, Math.ceil((ms - (t.ini + t.dur) * 60000) / 60000));
  return String(Math.max(1, Math.floor(ms / 60000)));
}
/** Cambia de periodo: los tiempos que se juegan dejan el reloj detenido en su inicio; las pausas lo detienen al final del tiempo. */
function ponerPeriodo(S: Estado, per: string, ahora: number): void {
  const antes = tramo(S), t = tramo(S, per), ms = clockMs(S.clock);
  S.period = per; S.added = 0;
  if (t) S.clock = { running: false, startedAt: ahora, baseMs: t.ini * 60000 };
  else S.clock = { running: false, startedAt: ahora, baseMs: antes ? Math.min(ms, (antes.ini + antes.dur) * 60000) : ms };
}

// ---- marca de los cambios ----
// Ordena los cambios entre equipos aunque sus relojes no coincidan: nunca es menor que la última marca vista de otro
// equipo (así, un cambio hecho después de ver otro siempre queda como más nuevo). Solo ordena (no es una hora): un
// equipo con el reloj muy adelantado arrastra la marca de todos, y así nunca deja "más viejos" los cambios de los demás.
let marcaMax = +(Almacen.leerTexto('marca') || 0) || 0;
function marca(): number { const t = Math.max(Date.now(), marcaMax + 1); marcaMax = t; Almacen.guardar('marca', String(t)); return t; }
function verMarca(at: unknown): void {
  const a = +(at as number) || 0;
  if (a > marcaMax) { marcaMax = a; Almacen.guardar('marca', String(a)); }
}
const ultimaMarca = (): number => marcaMax;

// ---- reloj ----
// Diferencia de reloj entre este equipo y el que envía los datos, para que el cronómetro
// coincida aunque los relojes de los dispositivos no estén exactamente iguales.
// ---- reloj común: el del overlay de OBS ----
// Las horas que van en el estado (inicio de la tanda, del reloj del partido, de la música, efectos) se escriben en la
// hora de OBS, que es quien las muestra. El overlay de OBS usa su propio reloj (clockSkew = 0); cada panel estima su
// desfase con OBS a partir de sus avisos de estado (/musicst), tomando el menor de los últimos (el de menos demora de
// red): así no salta con cada mensaje ni depende de qué otro equipo habló último. La vista previa usa el del panel.
let clockSkew = 0;
const MUESTRAS_OBS: { d: number; t: number; de: string }[] = [];
function notarObs(sentAt: number | undefined, de: string): void {
  if (!sentAt) return;
  const t = Date.now(), d = t - sentAt; if (Math.abs(d) > 864e5) return;
  // (si hay más de un OBS, vale el que avisó último)
  MUESTRAS_OBS.push({ d, t, de }); while (MUESTRAS_OBS.length > 40 || (MUESTRAS_OBS.length && t - MUESTRAS_OBS[0].t > 120000)) MUESTRAS_OBS.shift();
  clockSkew = Math.min(...MUESTRAS_OBS.filter(x => x.de === de).map(x => x.d));
}
function clockMs(c: Reloj): number {
  return c.baseMs + (c.running ? (Date.now() - clockSkew) - c.startedAt : 0);
}

// ---- grupos de datos (ConfigPartido / EstadoVivo) ----
const CLAVES_CONFIG: readonly ClaveConfig[] = ['leagueLogoId', 'subtitle', 'introTitle', 'introSub', 'resultTitle', 'halfTitle', 'stadium', 'champTitle', 'champSub',
  'colors', 'palette', 'palettes', 'bugSize', 'bugShape', 'lite', 'lineupMode', 'holoPos', 'holoStyle', 'holoRows', 'holoPlayer', 'pensStyle'];
const CLAVES_EQUIPO_CONFIG: readonly (keyof EquipoConfig)[] = ['logo', 'logoId', 'kit', 'name', 'abbr', 'formation', 'roster', 'xi', 'subs', 'holo'];
/** Vista de solo lectura de la configuración del partido. */
function configDe(S: Estado): ConfigPartido { return S as ConfigPartido; }
/** Vista de solo lectura del estado en vivo. */
function vivoDe(S: Estado): EstadoVivo { return S as EstadoVivo; }
