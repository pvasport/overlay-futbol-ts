// =====================================================================================
// Tipos de bloque de la tanda: cada tipo reúne en un solo lugar todo lo suyo (polimorfismo): nombre y campos del
// editor, valores de muestra, mínimos y prioridad del reparto, franja, ajuste de textos, de qué datos del marcador
// depende (firma), cuánto dura y cómo se dibuja. Agregar un tipo nuevo = agregar una entrada aquí (y su resumen
// en src/ui/panel/tanda.svelte.ts: el compilador avisa si falta).
// =====================================================================================
// Campos editables de cada tipo: [clave, etiqueta, tipo, (sub-campos, máximo)]
// Campos: [clave, etiqueta, tipo de campo, (opciones o sub-campos), (máximo)]
type CampoTanda = [string, string, string, any?, number?];
/** Lo que recibe el dibujo de un bloque (en este orden, para que cada tipo pida solo lo que usa). */
type CtxBloque = [e: (s: unknown) => string, img: (src: unknown, cls?: string) => string, br: (s: unknown) => string, m: DatosEquipoTanda[],
  S1: Record<string, any>, S: Estado | null, L: Logos | null];
interface DefBloque {
  name: string; sync?: string; f: CampoTanda[]; ic?: string;
  base: { dur: number; [k: string]: any };   // contenido de muestra de un bloque nuevo
  min?: number; prio?: number;                // reparto automático: mínimo (s) para que la animación se vea completa; peso extra
  video?: true; sinFranja?: true;             // video a pantalla completa; sin la franja inferior del marcador
  fit?: [string, number, number?][];          // textos que se achican solos: [selector, ancho máx., alto máx.]
  firma?: (b: BloqueTanda, S: Estado, m: DatosEquipoTanda[], L?: Logos | null) => string;   // datos del marcador que usa (redibuja si cambian)
  segs?: (b: BloqueTanda) => number;          // duración en segundos (si no: la duración elegida)
  durPropia?: string;                         // la duración la fijan sus propios campos: el campo Duración no se edita (se muestra con este aviso)
  req?: Opcional;                             // solo corre si el partido activo lo lleva (formación, holograma, campeonato)
  html: (b: BloqueTanda, ...c: CtxBloque) => string;
}
/** Cuenta regresiva al inicio: minutos (0 a 120; sin dato, 5) y segundos (0 a 59); al menos 1 segundo. */
function TND_segsCuenta(b: BloqueTanda): number {
  const n = (v: unknown, def: number, max: number) => { const x = Math.round(+(v as number)); return v === '' || v == null || !Number.isFinite(x) ? def : Math.min(max, Math.max(0, x)); };
  return Math.max(1, n(b.mins, 5, 120) * 60 + n(b.sg, 0, 59));
}
/** Segundos → "mm:ss". */
const TND_mmss = (s: number): string => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
const TND_sigM = (b: BloqueTanda, S: Estado, m: DatosEquipoTanda[]): string => JSON.stringify(m);
const TND_segVideo = (b: BloqueTanda): number => TND_CLIPS[b.clip] || TND_CLIPS[TND_def(b.type).base.clip] || 5;
const TND_htmlVideo = (b: BloqueTanda, e: CtxBloque[0]): string => { const u = TND_clipSrc(b); if (!u) return `<div class="novid">📚 Elige un video de Recursos para este bloque</div>`; if (TND_MEDIA.sinVideo) return `<div class="novid">🎬 ${e(nombreVideo(u))}</div>`; return `<video class="clipv" muted playsinline preload="auto" data-src="${e(u)}" src="${e(urlSegura(TND_src(u)))}"></video>`; };
const TND_TYPES = {
  open: {
    name: 'Cortina de entrada', f: [['title', 'Título', 'text'], ['sub', 'Subtítulo', 'text'], ['logo', 'Logo (vacío = logo de la liga)', 'img'], ['logo2', 'Segundo logo (opcional)', 'img'], ['c1', 'Color franja 1', 'color'], ['c2', 'Color franja 2', 'color']],
    ic: '🎬',
    base: { dur: 6, title: 'ENTRETIEMPO', sub: 'FINAL REGIONAL DE SELECCIONES · SUB 17', logo: '', logo2: '', c1: '#F9DF19', c2: '#0E4F22' },
    min: 5,
    sinFranja: true,
    fit: [['.ttl', 1780], ['.sub', 1780]],
    firma: (b, S, m, L) => b.logo ? '' : leagueLogo(S, L),
    html: (b, e, img, _br, _m, _S1, S, L) => `<div class="bar b1" style="background:${b.c1}"></div><div class="bar b2" style="background:${b.c2}"></div>${b.logo2 ? `<div class="logos2">${img(b.logo || (leagueLogo(S, L)))}${img(b.logo2)}</div>` : img(b.logo || (leagueLogo(S, L)), 'logo')}
      <div class="ttl">${[...(b.title || '')].map((c, i) => `<span style="animation-delay:${.6 + i * .05}s">${c === ' ' ? '&nbsp;' : e(c)}</span>`).join('')}</div>
      <div class="sub">${e(b.sub)}</div><div class="shine"></div>`
  },
  match: {
    name: 'Ficha del partido', sync: 'Escudos y nombres completos desde el marcador.', f: [['comp', 'Competencia', 'text'], ['phase', 'Fase', 'text'], ['venue', 'Estadio', 'text'], ['date', 'Fecha', 'text'], ['time', 'Hora', 'text']],
    ic: '🆚',
    base: { dur: 10, comp: 'FINAL REGIONAL DE SELECCIONES SUB 17', phase: 'GRAN FINAL', venue: 'ESTADIO SAUSALITO', date: 'VIERNES 5 DE DICIEMBRE', time: '15:00 HRS' },
    min: 6,
    fit: [['.comp', 1700], ['.ph', 1700], ['.tm b', 600], ['.info', 1700]],
    firma: TND_sigM,
    html: (b, e, img, _br, m) => `<div class="comp">${e(b.comp)}</div><div class="ph">${e(b.phase)}</div>
      <div class="vsrow"><div class="tm l">${img(m[0].logo)}<b>${e(m[0].name)}</b></div><div class="vs">VS</div><div class="tm r">${img(m[1].logo)}<b>${e(m[1].name)}</b></div></div>
      <div class="info"><span>🏟️ ${e(b.venue)}</span><span>📅 ${e(b.date)}</span><span>🕒 ${e(b.time)}</span></div>`
  },
  path: {
    req: 'holo',
    name: 'Camino a la final', sync: 'Resultados cargados en el Holograma de cada equipo (Pre-Live → Holograma).', f: [['title', 'Título', 'text']],
    ic: '🛤️',
    base: { dur: 12, title: 'CAMINO A LA FINAL' },
    min: 7,
    fit: [['.lead', 1700], ['.ph2 b', 620], ['.pr .rv', 300]],
    firma: (b, S, m) => JSON.stringify([m[0].name, m[0].logo, m[1].name, m[1].logo, (S.team1.holo || {}).path, (S.team2.holo || {}).path]),
    html: (b, e, img, _br, m, S1) => {
      const col = (n: Lado) => { const t = S1['team' + n] || {}, rows: RondaCamino[] = ((t.holo || {}).path || []).filter((r: RondaCamino) => (r.rival || '').trim() || r.gf !== '' && r.gf != null && r.gf !== '');
        const st = typeof holoStats === 'function' ? holoStats(rows) : null;
        const res = (r: RondaCamino): [string, string] => { const a = +r.gf, c = +r.gc; if (r.gf === '' || r.gc === '') return ['', '']; if (a > c) return ['G', 'w']; if (a < c) return ['P', 'l']; return r.pen ? ['PEN', 'p'] : ['E', 'd']; };
        return `<div class="pc${rows.length > 4 ? ' many' : ''}"><div class="ph2">${img(m[n - 1].logo)}<b>${e(m[n - 1].name)}</b></div>
          ${rows.length ? rows.map((r: RondaCamino, i: number) => { const [tx, cl] = res(r); return `<div class="pr" style="animation-delay:${.6 + i * .15 + (n - 1) * .1}s"><span class="rd">${e(r.round)}</span><span class="rv">${e(r.rival)}</span><span class="sc">${e(r.gf)} - ${e(r.gc)}${r.pen ? ` <small>(${e(r.pen)})</small>` : ''}</span><span class="rs ${cl}">${tx}</span></div>`; }).join('') : '<div class="pr none">Sin resultados cargados</div>'}
          ${st && rows.length ? `<div class="pst"><span><b>${st.gf}</b> goles a favor</span><span><b>${st.gc}</b> en contra</span><span><b>${st.vallas}</b> vallas invictas</span></div>` : ''}</div>`; };
      return `<div class="lead">${e(b.title)}</div><div class="pcs">${col(1)}${col(2)}</div>`;
    }
  },
  xi: {
    req: 'form',
    name: 'Formación titular', sync: 'Titulares, esquema y DT desde Pre-Live → Formaciones y Holograma.', f: [['team', 'Equipo', 'sel', [['1', 'Equipo 1 (local)'], ['2', 'Equipo 2 (visita)']]], ['title', 'Título', 'text']],
    ic: '📋',
    base: { dur: 12, team: '1', title: 'FORMACIÓN TITULAR' },
    min: 8,
    fit: [['.side b', 520], ['.dt', 520], ['.lst .lead', 1000]],
    firma: (b, S, m) => { const t = S[b.team === '2' ? 'team2' : 'team1']; return JSON.stringify([t.name, t.formation, t.xi, (t.holo || {}).staff, m.map(x => x.logo)]); },
    html: (b, e, img, _br, m, S1) => {
      const n = b.team === '2' ? 2 : 1, t = S1['team' + n] || {}, X: Partial<OnceTitular> = typeof xiLines === 'function' && t.xi ? xiLines(t) : {}, rows: [string, string, string][] = [];
      (typeof XI_KEYS !== 'undefined' ? XI_KEYS : []).forEach(k => (X[k] || []).forEach((p: Puesto) => { if (p.name) rows.push([p.num, p.name, XI_POS[k]]); }));
      const dt = TND_dt(t), K = m[n - 1].kc;
      return `<div class="side" style="--k1:${K[0]};--k2:${K[1]}">${img(m[n - 1].logo)}<b>${e(m[n - 1].name)}</b><div class="fm">${e(t.formation || '')}</div>${dt ? `<div class="dt"><small>DIRECTOR TÉCNICO</small>${e(dt)}</div>` : ''}</div>
        <div class="lst"><div class="lead">${e(b.title)}</div>${rows.length ? `<div class="pls">${rows.map((r, i) => `<div class="pl" style="animation-delay:${.5 + i * .07}s"><i style="background:${K[0]};color:${K[1]}">${e(r[0])}</i><span>${e(r[1])}</span><small>${e(r[2])}</small></div>`).join('')}</div>` : '<div class="none">Formación por confirmar</div>'}</div>`;
    }
  },
  refs: {
    name: 'Árbitros y cuerpos técnicos', sync: 'Los directores técnicos se toman del cuerpo técnico cargado en el Holograma.', f: [['title', 'Título', 'text'], ['ref', 'Árbitro central', 'text'], ['a1', 'Asistente 1', 'text'], ['a2', 'Asistente 2', 'text'], ['fourth', 'Cuarto árbitro', 'text']],
    ic: '🧑‍⚖️',
    base: { dur: 10, title: 'ÁRBITROS Y CUERPOS TÉCNICOS', ref: 'NOMBRE APELLIDO', a1: 'NOMBRE APELLIDO', a2: 'NOMBRE APELLIDO', fourth: 'NOMBRE APELLIDO' },
    min: 6,
    fit: [['.lead', 1700], ['.rf b', 360], ['.dtc b', 600], ['.dtc small', 600]],
    firma: (b, S, m) => JSON.stringify([m.map(x => x.name + x.logo), TND_dt(S.team1), TND_dt(S.team2)]),
    html: (b, e, img, _br, m, S1) => {
      const R = [['ÁRBITRO CENTRAL', b.ref], ['ASISTENTE 1', b.a1], ['ASISTENTE 2', b.a2], ['CUARTO ÁRBITRO', b.fourth]];
      return `<div class="lead">${e(b.title)}</div><div class="terna">${R.map(([r, n], i) => `<div class="rf" style="animation-delay:${.4 + i * .12}s"><span>🧑‍⚖️</span><small>${r}</small><b>${e(n || '—')}</b></div>`).join('')}</div>
        <div class="dts">${[1, 2].map(n => `<div class="dtc">${img(m[n - 1].logo)}<div><small>DIRECTOR TÉCNICO · ${e(m[n - 1].name)}</small><b>${e(TND_dt(S1['team' + n] || {}) || '—')}</b></div></div>`).join('')}</div>`;
    }
  },
  count: {
    name: 'Cuenta regresiva al inicio', sync: 'Dura exactamente el tiempo indicado (minutos y segundos).', f: [['title', 'Título', 'text'], ['mins', 'Minutos', 'num', [0, 120]], ['sg', 'Segundos', 'num', [0, 59]], ['sub', 'Texto inferior', 'text']],
    ic: '⏳',
    durPropia: 'Se define con Minutos y Segundos',
    base: { dur: 300, mins: 5, sg: 0, title: 'EL PARTIDO COMIENZA EN', sub: 'FINAL REGIONAL DE SELECCIONES · SUB 17' },
    sinFranja: true,
    fit: [['.ttl2', 1700], ['.vsm .tmc span', 640], ['.sub', 1700]],
    firma: TND_sigM,
    segs: TND_segsCuenta,
    html: (b, e, img, _br, m) => `<div class="ttl2">${e(b.title)}</div><div class="clk">${TND_mmss(TND_segsCuenta(b))}</div>
      <div class="vsm"><div class="tmc">${img(m[0].logo)}<span>${e(m[0].name)}</span></div><i>VS</i><div class="tmc">${img(m[1].logo)}<span>${e(m[1].name)}</span></div></div><div class="sub">${e(b.sub)}</div>`
  },
  kickoff: {
    name: 'Cortina de inicio', sync: 'Escudos desde el marcador.', f: [['title', 'Título', 'text'], ['sub', 'Texto inferior', 'text']],
    ic: '💥',
    base: { dur: 6, title: '¡COMIENZA LA FINAL!', sub: 'SUB 17 · 2026' },
    min: 4,
    sinFranja: true,
    fit: [['.ttl2', 1780], ['.sub', 1700]],
    firma: TND_sigM,
    html: (b, e, img, _br, m) => `<div class="flash"></div>${img(m[0].logo, 'k1')}${img(m[1].logo, 'k2')}<div class="ttl2">${e(b.title)}</div><div class="sub">${e(b.sub)}</div>`
  },
  res: {
    name: 'Resumen del partido', sync: 'Nombres, escudos, marcador, goles y tarjetas se toman del marcador global.', f: [['head', 'Encabezado', 'text'], ['gl', 'Título de goles', 'text'], ['cl', 'Título de tarjetas', 'text']],
    ic: '📊',
    base: { dur: 10, head: 'RESUMEN · PRIMER TIEMPO', gl: 'GOLES', cl: 'TARJETAS' },
    min: 6,
    sinFranja: true,
    fit: [['.hd', 1260], ['.num', 470], ['.tm b', 400], ['.gl', 560], ['.crd', 560]],
    firma: (b, S, m) => JSON.stringify(m),
    html: (b, e, img, _br, m, _S1, S, L) => {
      const col = (x: DatosEquipoTanda, k?: number) => `<div class="col"><small>${e(b.gl)}</small>${x.goals.length ? x.goals.slice(0, 5).map(g => `<div class="gl">⚽ ${e(g)}</div>`).join('') + (x.goals.length > 5 ? `<div class="gl">+${x.goals.length - 5} más</div>` : '') : '<div class="gl none">Sin goles</div>'}
        <small>${e(b.cl)}</small><div class="crd"><span><i class="y"></i><b>${x.yellow}</b> ${x.yellow === 1 ? 'amarilla' : 'amarillas'}</span><span><i class="r"></i><b>${x.red}</b> ${x.red === 1 ? 'roja' : 'rojas'}</span></div></div>`;
      return `<div class="card"><div class="hd">${e(b.head)}</div>
        <div class="sc"><div class="tm">${img(m[0].logo)}<b>${e(m[0].name)}</b></div><div class="num"><i>${e(m[0].score)}</i><span> - </span><i>${e(m[1].score)}</i>${S && TND_final(S, L).pen ? `<div class="pn">Penales ${m[0].pens} - ${m[1].pens}</div>` : ''}</div><div class="tm">${img(m[1].logo)}<b>${e(m[1].name)}</b></div></div>
        <div class="det">${col(m[0])}${col(m[1])}</div></div>`;
    }
  },
  promo: {
    name: 'Autopromoción', f: [['q1', 'Pregunta', 'text'], ['q2', 'Pregunta (destacado)', 'text'], ['items', 'Lista (una por línea)', 'area'], ['media', 'Pantalla inclinada', 'sel', [['draw', '🏟️ Dibujo: cancha con el marcador'], ['video', '🎬 Video: 2 repeticiones en secuencia y bucle'], ['photo', '🖼️ Foto: la que subas abajo']]], ['img', 'Foto (para la opción Foto)', 'img'], ['ig', 'Instagram', 'text'], ['wa', 'WhatsApp', 'text']],
    ic: '📣',
    base: { dur: 12, media: 'video', q1: '¿QUIERES TU PARTIDO', q2: 'TRANSMITIDO ASÍ?', items: 'Marcador y estadísticas en vivo\nRepeticiones de goles\nGráficos 3D, hologramas y celebraciones\nEn vivo por Instagram, YouTube o Facebook', img: '', ig: '@tu_cuenta', wa: '+56 9 XXXX XXXX' },
    min: 7,
    prio: 1.6,
    fit: [['.q', 1000, 330], ['li', 960], ['.ct div', 560]],
    firma: (b, S, m, L) => TND_media(b) === 'draw' ? m.map(x => x.abbr + x.score).join('|') + (leagueLogo(S, L) ? 'L' : '') : '',
    html: (b, e, img, _br, m, _S1, S, L) => `<div class="q">${e(b.q1)} <em>${e(b.q2)}</em></div>
      <ul>${TND_lines(b.items).map((l, i) => `<li style="animation-delay:${.8 + i * .2}s">${e(l)}</li>`).join('')}</ul>
      ${TND_media(b) === 'video' ? `<div class="mock vid">${TND_MEDIA.sinVideo ? '' : '<video muted playsinline preload="auto"></video><video muted playsinline preload="auto"></video>'}<div class="rec">● EN VIVO</div></div>`
        : TND_media(b) === 'photo' && b.img ? `<div class="mock photo">${img(b.img)}</div>` : `<div class="mock"><div class="pitch"></div><div class="mb"><i class="y">${leagueLogo(S, L) ? `<img src="${e(leagueLogo(S, L))}" alt="" style="height:30px">` : 'LIGA'}</i><i>${e(m[0].abbr)}</i><i class="y">${e(m[0].score)} - ${e(m[1].score)}</i><i>${e(m[1].abbr)}</i><i class="d">45:00</i></div><div class="rec">● EN VIVO</div><div class="pl">⚽</div></div>`}
      <div class="ct">${b.ig ? `<div><img class="ic" src="icons/instagram.png" alt="Instagram">${e(b.ig)}</div>` : ''}${b.wa ? `<div><img class="ic" src="icons/whatsapp.png" alt="WhatsApp">${e(b.wa)}</div>` : ''}</div>`
  },
  tor: {
    name: 'Próximos partidos', f: [['small', 'Texto pequeño', 'text'], ['title', 'Título', 'text'], ['items', 'Partidos (hasta 4)', 'list', [['date', 'Fecha', 'text'], ['time', 'Hora', 'text'], ['home', 'Local', 'text'], ['away', 'Visita', 'text']], 4], ['msg', 'Mensaje final', 'text']],
    ic: '📅',
    base: { dur: 10, small: 'NO TE LO PIERDAS', title: 'PRÓXIMOS PARTIDOS', items: [
    { date: 'SÁB 12 DIC', time: '16:00 hrs', home: 'VILLA ALEMANA', away: 'LIMACHE' }, { date: 'DOM 13 DIC', time: '11:00 hrs', home: 'CONCÓN', away: 'QUILPUÉ' }, { date: 'DOM 13 DIC', time: '17:30 hrs', home: 'VIÑA DEL MAR', away: 'VALPARAÍSO' }], msg: '📺 Transmisiones en vivo por nuestro Instagram · ¡Gracias por acompañarnos!' },
    min: 6,
    fit: [['.lead', 1700], ['.fx .t', 500], ['.fx .dt', 220], ['.msg', 1800]],
    html: (b, e) => `<div class="lead"><small>${e(b.small)}</small>${e(b.title)}</div>
      <div class="fxs">${(b.items || []).slice(0, 4).map((f: Record<string, string>, i: number) => `<div class="fx" style="animation-delay:${.3 + i * .2}s"><div class="dt">${e(f.date)}<small>${e(f.time)}</small></div><div class="t">${e(f.home)}</div><div class="vs">VS</div><div class="t r">${e(f.away)}</div></div>`).join('')}</div>
      <div class="msg">${e(b.msg)}</div>`
  },
  close: {
    name: 'Cortina de salida', sync: 'Los escudos son los de los equipos del marcador.', f: [['small', 'Texto pequeño', 'text'], ['title', 'Título', 'text'], ['secs', 'Segundos de cuenta regresiva', 'num']],
    ic: '⏱️',
    base: { dur: 11, small: 'VOLVEMOS A LA CANCHA', title: 'COMIENZA EL SEGUNDO TIEMPO', secs: 10 },
    sinFranja: true,
    fit: [['.ttl', 1800]],
    firma: (b, S, m) => m[0].logo + '|' + m[1].logo,
    durPropia: 'Se define con Segundos de cuenta regresiva',
    segs: b => Math.max(1, Math.round(+b.secs || 10)),
    html: (b, e, img, _br, m) => `${img(m[0].logo, 'lg l1')}${img(m[1].logo, 'lg l2')}
      <div class="ring"><svg viewBox="0 0 420 420"><circle cx="210" cy="210" r="190" fill="rgba(4,22,10,.85)" stroke="rgba(255,255,255,.15)" stroke-width="20"/><circle class="arc" cx="210" cy="210" r="190" fill="none" stroke="var(--acc)" stroke-width="20" stroke-linecap="round" stroke-dasharray="1193.8" stroke-dashoffset="0"/></svg><div class="n">${Math.max(1, +b.secs || 10)}</div></div>
      <div class="ttl"><small>${e(b.small)}</small>${e(b.title)}</div>`
  },
  fulltime: {
    name: 'Final del partido', sync: 'Resultado, escudos y penales desde el marcador.', f: [['title', 'Título', 'text'], ['sub', 'Texto inferior', 'text']],
    ic: '🏁',
    base: { dur: 8, title: 'FINAL DEL PARTIDO', sub: 'FINAL REGIONAL DE SELECCIONES · SUB 17' },
    min: 5,
    sinFranja: true,
    fit: [['.ttl2', 1700], ['.tm b', 520], ['.num', 520], ['.sub', 1700]],
    firma: TND_sigM,
    html: (b, e, img, _br, m, S1, _S, L) => {
      const F = TND_final(S1 as Estado, L), w = F.w - 1;
      return `<div class="ttl2">${e(b.title)}</div>
        <div class="row3"><div class="tm${w === 0 ? ' win' : ''}">${img(m[0].logo)}<b>${e(m[0].name)}</b></div><div class="num">${e(m[0].score)}<span>-</span>${e(m[1].score)}</div><div class="tm${w === 1 ? ' win' : ''}">${img(m[1].logo)}<b>${e(m[1].name)}</b></div></div>
        ${F.pen ? `<div class="pens">Penales: ${m[0].pens} - ${m[1].pens}</div>` : ''}<div class="sub">${e(b.sub)}</div>`;
    }
  },
  mvp: {
    name: 'Figura del partido', f: [['title', 'Título', 'text'], ['team', 'Equipo', 'sel', [['1', 'Equipo 1'], ['2', 'Equipo 2']]], ['num', 'Número', 'text'], ['player', 'Jugador', 'text'], ['note', 'Detalle (opcional)', 'text'], ['photo', 'Foto (opcional)', 'img']],
    ic: '⭐',
    base: { dur: 10, title: 'FIGURA DEL PARTIDO', team: '1', num: '10', player: 'NOMBRE DEL JUGADOR', note: '', photo: '' },
    min: 6,
    sinFranja: true,
    fit: [['.ttl2', 1700], ['.who b', 760], ['.who small', 760], ['.who em', 760]],
    firma: TND_sigM,
    html: (b, e, img, _br, m) => {
      const n = b.team === '2' ? 2 : 1, K = m[n - 1].kc;
      return `<div class="stars">${'★'.repeat(5).split('').map((x, i) => `<i style="animation-delay:${.8 + i * .12}s">★</i>`).join('')}</div><div class="ttl2">${e(b.title)}</div>
        <div class="card2"><div class="ph3">${b.photo ? img(b.photo) : `<svg viewBox="0 0 200 200"><path d="M50 30 L80 18 Q100 34 120 18 L150 30 L182 62 L158 86 L148 76 L148 186 L52 186 L52 76 L42 86 L18 62 Z" fill="${K[0]}" stroke="${K[2]}" stroke-width="5"/><text x="100" y="140" text-anchor="middle" font-family="Poppins,Arial" font-weight="800" font-size="72" fill="${K[1]}">${e(b.num)}</text></svg>`}</div>
        <div class="who">${img(m[n - 1].logo)}<b>${e(b.player)}</b><small>${b.num ? '#' + e(b.num) + ' · ' : ''}${e(m[n - 1].name)}</small>${b.note ? `<em>${e(b.note)}</em>` : ''}</div></div>`;
    }
  },
  champ: {
    req: 'camp',
    name: 'Campeón', sync: 'Muestra el banner de campeón (franjas, título, escudos y papel picado) con los colores del equipo. En automático, el campeón sale del marcador y, si hay empate, de los penales.', f: [['team', 'Equipo campeón', 'sel', [['auto', 'Automático: el ganador según el marcador y los penales'], ['1', 'Equipo 1'], ['2', 'Equipo 2']]], ['info', 'Bajo la cinta', 'sel', [['full', 'Nombre del campeón y resultado'], ['name', 'Solo el nombre del campeón'], ['none', 'Nada (solo la cinta)']]]],
    ic: '🏆',
    base: { dur: 12, team: 'auto', info: 'full' },
    min: 8,
    sinFranja: true,
    firma: (b, S, m) => JSON.stringify(m) + TND_winner(S),
    html: () => ''
  },
  credits: {
    name: 'Créditos de la transmisión', sync: 'La velocidad define cuánto dura el desplazamiento: el bloque dura lo necesario para que pasen todos los créditos.', f: [['title', 'Título', 'text'], ['lines', 'Créditos · una por línea: cargo | nombre', 'area'], ['speed', 'Velocidad del texto', 'sel', [['mlenta', '🐢 Muy lenta'], ['lenta', 'Lenta'], ['normal', 'Normal'], ['rapida', '🐇 Rápida']]], ['logo', 'Logo', 'img']],
    ic: '🎞️',
    base: { dur: 14, speed: 'lenta', title: 'EQUIPO DE TRANSMISIÓN', lines: 'PRODUCCIÓN | PVA SPORT\nRELATO | NOMBRE APELLIDO\nCOMENTARIOS | NOMBRE APELLIDO\nCÁMARAS | NOMBRE APELLIDO\nREPETICIONES | NOMBRE APELLIDO\nGRÁFICOS | PVA SPORT', logo: 'logos/pva.png' },
    min: 8,
    segs: b => Math.max(Math.round(+(b.dur as number) || 8), TND_roll(b).need),
    html: (b, e, img) => {
      const ls = TND_lines(b.lines).map(l => l.split('|').map(x => x.trim()));
      const R = TND_roll(b);
      return `${img(b.logo, 'clogo')}<div class="roll" style="--rd:-${R.dist}px;animation-duration:${R.secs}s"><div class="ct2">${e(b.title)}</div>${ls.map(l => `<div class="cr"><small>${e(l[0] || '')}</small><b>${e(l[1] || '')}</b></div>`).join('')}</div>`;
    }
  },
  bye: {
    name: 'Cortina de despedida', f: [['title', 'Título', 'text'], ['sub', 'Texto inferior', 'text'], ['logo', 'Logo', 'img'], ['ig', 'Instagram', 'text'], ['wa', 'WhatsApp', 'text']],
    ic: '👋',
    base: { dur: 10, title: '¡GRACIAS POR ACOMPAÑARNOS!', sub: 'NOS VEMOS EN LA PRÓXIMA TRANSMISIÓN', logo: 'logos/pva.png', ig: '@pvasport', wa: '+56 9 3872 1239' },
    min: 5 ,
    sinFranja: true,
    fit: [['.ttl2', 1760], ['.sub', 1700], ['.ct div', 560]],
    html: (b, e, img) => `${img(b.logo, 'blogo')}<div class="ttl2">${e(b.title)}</div><div class="sub">${e(b.sub)}</div>
      <div class="ct">${b.ig ? `<div><img class="ic" src="icons/instagram.png" alt="Instagram">${e(b.ig)}</div>` : ''}${b.wa ? `<div><img class="ic" src="icons/whatsapp.png" alt="WhatsApp">${e(b.wa)}</div>` : ''}</div>`
  },
  pres: {
    name: 'Presentado por', f: [['lead', 'Texto superior', 'text'], ['logo', 'Logo del auspiciador', 'img'], ['icon', 'Ícono si no hay logo (emoji)', 'text'], ['name', 'Nombre (Enter = 2ª línea)', 'area'], ['slogan', 'Lema', 'text'], ['info', 'Dirección / info', 'text'], ['ig', 'Instagram', 'text'], ['wa', 'WhatsApp', 'text'], ['col', 'Color del nombre', 'color'], ['icol', 'Color del círculo del ícono', 'color'], ['card', 'Color de la tarjeta', 'color']],
    base: { dur: 8, lead: 'ESTE PARTIDO ES PRESENTADO POR', logo: '', icon: '⚽', name: 'DEPORTES\nEL GOLAZO', slogan: 'TODO PARA TU EQUIPO', info: '📍 Av. Ejemplo 123, Viña del Mar · Camisetas, balones y calzado', ig: '@deporteselgolazo', wa: '+56 9 1111 2222', col: '#C62828', icol: '#E53935', card: '#FFFFFF' },
    min: 6,
    prio: 1.6,
    fit: [['.lead', 1800], ['.spn .nm', 560], ['.spn .nm small', 560], ['.info', 1800], ['.soc', 1700]],
    html: (b, e, img, br) => `<div class="lead">${e(b.lead)}</div>
      <div class="spn" style="background:${b.card}"><div class="ico${b.logo ? ' img' : ''}" style="${b.logo ? '' : `background:linear-gradient(135deg,${b.icol},#00000088)`}">${b.logo ? img(b.logo) : e(b.icon)}</div><div class="nm" style="color:${b.col}">${br(b.name)}<small>${e(b.slogan)}</small></div></div>
      <div class="info">${e(b.info)}</div>${TND_soc(b)}`
  },
  avA: {
    name: 'Aviso pantalla completa', f: [['brand', 'Negocio', 'text'], ['img', 'Foto del producto', 'img'], ['icon', 'Ícono si no hay foto (emoji)', 'text'], ['head', 'Título (Enter = 2ª línea)', 'area'], ['desc', 'Descripción', 'text'], ['pTop', 'Texto sobre el precio', 'text'], ['price', 'Precio u oferta', 'text'], ['pBot', 'Texto bajo el precio', 'text'], ['phone', 'Teléfono', 'text'], ['addr', 'Dirección', 'text'], ['ig', 'Instagram', 'text'], ['wa', 'WhatsApp', 'text'], ['circ', 'Color del círculo', 'color'], ['tag', 'Color del sello', 'color'], ['bar', 'Color de la barra inferior', 'color']],
    base: { dur: 12, brand: 'SANGUCHERÍA LA ESQUINA', img: '', icon: '🥪', head: 'COMBO\nENTRETIEMPO', desc: 'Churrasco italiano + bebida 500 cc', pTop: 'SOLO', price: '$3.990', pBot: 'HOY', phone: '📲 +56 9 1234 5678', addr: '📍 Calle Ejemplo 456', ig: '@laesquina', wa: '', circ: '#F0A23A', tag: '#E53935', bar: '#F9DF19' },
    min: 7,
    sinFranja: true,
    fit: [['.brand', 900], ['.h', 920], ['.d', 900], ['.tag b', 280], ['.bot', 1840]],
    html: (b, e, img, br) => `<div class="pic" style="background:radial-gradient(circle at 40% 35%,#ffffff55,${b.circ} 70%)">${b.img ? img(b.img) : `<span>${e(b.icon)}</span>`}</div>
      <div class="brand">${e(b.brand)}</div><div class="h">${br(b.head)}</div><div class="d">${e(b.desc)}</div>
      ${b.price ? `<div class="tag" style="background:${b.tag}"><small>${e(b.pTop)}</small><b>${e(b.price)}</b><small>${e(b.pBot)}</small></div>` : ''}
      <div class="bot" style="background:${b.bar}">${b.phone ? `<span>${e(b.phone)}</span>` : ''}${b.addr ? `<span>${e(b.addr)}</span>` : ''}${b.ig ? `<span><img class="ic" src="icons/instagram.png" alt="Instagram">${e(b.ig)}</span>` : ''}${b.wa ? `<span><img class="ic" src="icons/whatsapp.png" alt="WhatsApp">${e(b.wa)}</span>` : ''}</div>`
  },
  avB: {
    name: 'Aviso marco en L', f: [['logo', 'Logo', 'img'], ['icon', 'Ícono si no hay logo (emoji)', 'text'], ['name', 'Nombre (Enter = 2ª línea)', 'area'], ['slogan', 'Lema', 'text'], ['offers', 'Ofertas que rotan · una por línea: texto | destacado | texto chico', 'area'], ['ticker', 'Cinta inferior (separa con ·)', 'text'], ['contact', 'Contacto', 'text'], ['ig', 'Instagram', 'text'], ['wa', 'WhatsApp', 'text'], ['col', 'Color del marco', 'color'], ['col2', 'Color del marco (degradado)', 'color']],
    base: { dur: 14, logo: '', icon: '🔧', name: 'FERRETERÍA\nEL TORNILLO', slogan: 'DESDE 1998', offers: 'TALADROS | -20%\nPINTURAS | 2x1\nDESPACHO | GRATIS | en tu comuna', ticker: 'HERRAMIENTAS · PINTURAS · GASFITERÍA · ELECTRICIDAD · MATERIALES DE CONSTRUCCIÓN · ABIERTO DOMINGO', contact: '📍 Calle Ejemplo 789', ig: '@eltornillo', wa: '+56 9 8765 4321', col: '#123F8A', col2: '#0B2557' },
    min: 9,
    sinFranja: true,
    fit: [['.lft .nm', 390], ['.lft .nm small', 390], ['.rot div', 360], ['.btm .ph', 1440]],
    html: (b, e, img, br) => {
      const of = TND_lines(b.offers).map(l => l.split('|').map(x => x.trim())), n = Math.max(1, of.length), k = TND_rotKF(n);
      const parts = String(b.ticker || '').split('·').map(x => x.trim()).filter(Boolean);
      return `<div class="lft" style="background:linear-gradient(180deg,${b.col},${b.col2})"><div class="ico">${b.logo ? img(b.logo) : e(b.icon)}</div><div class="nm">${br(b.name)}<small>${e(b.slogan)}</small></div>
        <div class="rot">${of.map((o, i) => `<div style="animation:${k} ${n * 3}s ${i * 3}s infinite">${e(o[0] || '')}<b>${e(o[1] || '')}</b>${e(o[2] || '')}</div>`).join('')}</div></div>
        <div class="btm" style="background:linear-gradient(180deg,${b.col2},#00000099)"><div class="tk" style="animation-duration:${Math.max(12, (b.ticker || '').length * .22)}s">${parts.map(e).join(' <span>★</span> ')}</div><div class="ph">${b.contact ? `<span>${e(b.contact)}</span>` : ''}${b.ig ? `<span><img class="ic" src="icons/instagram.png" alt="Instagram">${e(b.ig)}</span>` : ''}${b.wa ? `<span><img class="ic" src="icons/whatsapp.png" alt="WhatsApp">${e(b.wa)}</span>` : ''}</div></div>
        <div class="live">● EN VIVO</div>`;
    }
  },
  avC: {
    name: 'Muro de auspiciadores', f: [['small', 'Texto pequeño', 'text'], ['title', 'Título', 'text'], ['items', 'Auspiciadores (hasta 9)', 'list', [['img', 'Logo', 'img'], ['icon', 'Ícono (emoji)', 'text'], ['name', 'Nombre', 'text'], ['cat', 'Rubro', 'text'], ['ig', 'Instagram', 'text'], ['wa', 'WhatsApp', 'text']], 9]],
    base: { dur: 10, small: 'GRACIAS A', title: 'AUSPICIAN ESTA TRANSMISIÓN', items: [
    { img: '', icon: '⚽', name: 'DEPORTES EL GOLAZO', cat: 'ARTÍCULOS DEPORTIVOS', ig: '@elgolazo' }, { img: '', icon: '🥪', name: 'SANGUCHERÍA LA ESQUINA', cat: 'COMIDA RÁPIDA', wa: '+56 9 1234 5678' }, { img: '', icon: '🔧', name: 'FERRETERÍA EL TORNILLO', cat: 'HERRAMIENTAS' },
    { img: '', icon: '🚗', name: 'TALLER DON LUCHO', cat: 'MECÁNICA' }, { img: '', icon: '🥖', name: 'PANADERÍA TRIGO DE ORO', cat: 'PAN AMASADO' }, { img: '', icon: '💊', name: 'FARMACIA DEL BARRIO', cat: 'SALUD' }] },
    min: 7,
    prio: 1.6 ,
    fit: [['.lead', 1700], ['.lg b', 400], ['.lg small', 400], ['.lg .soc2', 400]],
    html: (b, e, img) => {
      const it = (b.items || []).slice(0, 9);
      return `<div class="lead"><small>${e(b.small)}</small>${e(b.title)}</div>
        <div class="grid${it.length > 6 ? ' small' : ''}" style="grid-template-columns:repeat(${Math.min(3, Math.max(1, it.length))},1fr)">${it.map((w: Record<string, string>, i: number) => `<div class="lg" style="animation-delay:${.3 + i * .15}s, ${1.2 + i * .2}s">${w.img ? img(w.img) : `<span>${e(w.icon)}</span>`}<b>${e(w.name)}</b><small>${e(w.cat)}</small>${TND_soc(w, 'soc2')}</div>`).join('')}</div>`;
    }
  },
  vArfa: {
    name: 'Video ARFA SUB 17', sync: 'Video a pantalla completa, sin sonido. Dura lo que dura el video.', f: [['clip', 'Versión', 'sel', [['arfa-verde', '🟢 Verde']]]],
    ic: '🎞️',
    base: { dur: 5, clip: 'arfa-verde' },
    video: true,
    sinFranja: true,
    segs: TND_segVideo,
    html: TND_htmlVideo
  },
  vPva: {
    name: 'Video PVA SPORT', sync: 'Video a pantalla completa, sin sonido. Dura lo que dura el video.', f: [['clip', 'Versión', 'sel', [['pva-negro', '⚫ Negro'], ['pva-rojo', '🔴 Rojo vino'], ['pva-azul', '🔵 Azul'], ['pva-negro-v2', '⚫ Negro · versión 2'],
      ['pva-2027-logo-blanco', '⚪ PVA 2027 · Logo blanco'], ['pva-2027-logo-capas', '🌈 PVA 2027 · Logo con capas'], ['pva-2027-placa-amarilla', '🟡 PVA 2027 · Placa amarilla'], ['pva-2027-barra-colores', '🎨 PVA 2027 · Barra de colores'], ['pva-2027-contorno', '🔷 PVA 2027 · Contorno'], ['pva-2027-circulo-turquesa', '🟢 PVA 2027 · Círculo turquesa'], ['pva-2027-neon', '💡 PVA 2027 · Neón'], ['pva-tunel', '🏟️ Túnel a la cancha (sale en blanco)']]]],
    ic: '🎞️',
    base: { dur: 5, clip: 'pva-negro' },
    video: true,
    sinFranja: true,
    segs: TND_segVideo,
    html: TND_htmlVideo
  },
  vUser: {
    name: 'Video de Recursos', sync: 'Un video que subiste en la pestaña Recursos. Pantalla completa, sin sonido. Dura lo que dura el video.', f: [['clip', 'Video', 'sel', [['', '— Aún no hay videos en Recursos —']]]],
    ic: '📚',
    base: { dur: 5, clip: '' },
    video: true,
    sinFranja: true,
    segs: TND_segVideo,
    html: TND_htmlVideo
  }
} satisfies Record<string, DefBloque>;
type TipoTanda = keyof typeof TND_TYPES;
const TND_def = (t: string): DefBloque => (TND_TYPES as Record<string, DefBloque>)[t];
const TND_VTYPES: readonly string[] = Object.keys(TND_TYPES).filter(k => TND_def(k).video);
/** Bloques del menú "Otros bloques" (en el orden del registro): los que tienen ícono y no son video. */
const TND_OTHER: readonly string[] = Object.keys(TND_TYPES).filter(k => TND_def(k).ic && !TND_def(k).video);
