// Acciones del partido que usan varias pantallas (diseño Clásico y los diseños Consola y Táctil).
// Cada una cambia el estado con cambiar() y lo envía a OBS: así cualquier diseño hace exactamente lo mismo.
import { cambiar, panel } from './contexto.svelte';
import { equipo } from './util';
import { presionar, pre, alAire, BOTONES, cancelarPrevio } from './previsualizacion.svelte';
import { conDeshacer } from './deshacer.svelte';
const nom = (n: Lado): string => { const c = panel(); return c ? equipo(c.S, n).abbr || equipo(c.S, n).name : ''; };

// ---- marcador ----
/** + / − sin animación. */
/** − quita también el último goleador (la lista nunca tiene más goles que el marcador); un + justo después lo devuelve
 *  (corregir un toque de más no pierde el nombre). */
const quitados: Record<Lado, Gol[]> = { 1: [], 2: [] };
export function sumar(n: Lado, d: number): void {
  conDeshacer(`${d > 0 ? '+' : '−'} gol ${nom(n)}`, () => cambiar((S, c) => {
    const t = equipo(S, n), g = (t.goals = t.goals || []); t.score = Math.max(0, t.score + d);
    if (d < 0) { fxQuitarGol(S, c.ahora()); while (g.length > t.score) quitados[n].push(g.pop()!); }
    else if (g.length < t.score && quitados[n].length) g.push(quitados[n].pop()!);
  }));
}
/** ¡GOL!: suma 1, lanza la animación, anota el minuto del cronómetro (12:30 → 12') y, 2 s después, la pirotecnia. */
export function gol(n: Lado): void {
  conDeshacer(`¡GOL! ${nom(n)}`, () => cambiar((S, c) => {
    const t = equipo(S, n); t.score++; S.goal = { team: n, id: Date.now() }; fxConGol(S, c.ahora()); quitados[n].length = 0;
    (t.goals = t.goals || []).push({ min: minutoDeJuego(S), name: '' });   // en el descuento: "45+2"
  }));
}
/** Tarjeta amarilla o roja (+1 lanza el aviso flotante en el overlay). */
export function tarjeta(n: Lado, tipo: 'yellow' | 'red', d: number): void {
  conDeshacer(`${d > 0 ? '' : 'Quitar '}tarjeta ${tipo === 'yellow' ? 'amarilla' : 'roja'} ${nom(n)}`, () => cambiar(S => {
    const t = equipo(S, n); t[tipo] = Math.max(0, (t[tipo] || 0) + d);
    if (d > 0) S.cardEv = { team: n, type: tipo, id: Date.now() };
  }));
}

// ---- cronómetro ----
/** Iniciar / pausar. Al iniciar se bloquea Pre-Live ("Partido en curso"). */
/** Reloj a cero (detenido). */
export function relojReiniciar(): void { conDeshacer('Reloj reiniciado', () => cambiar(S => { S.clock = { running: false, startedAt: 0, baseMs: 0 }; })); }
/** Tarjetas de un equipo a cero (amarillas y rojas del marcador). */
export function tarjetasCero(n: Lado): void { conDeshacer(`Tarjetas de ${nom(n)} a cero`, () => cambiar(S => { const t = equipo(S, n); if (!t.yellow && !t.red) return false; t.yellow = 0; t.red = 0; })); }
export function relojIniciarPausar(): void {
  const c0 = panel(); const corre = !!c0?.S.clock.running;
  conDeshacer(corre ? 'Reloj pausado' : 'Reloj iniciado', () => cambiar((S, c) => {
    const r = S.clock;
    if (r.running) { r.baseMs = clockMs(r); r.running = false; } else { r.startedAt = c.ahora(); r.running = true; }
    if (r.running && !c.bloqueado() && !c.sinBloqueo) { c.bloquear(true, '🔒 Partido en curso: Pre-Live bloqueado para evitar cambios por error'); return false; }
  }));
}
/** Suma o resta segundos al reloj. */
export function relojAjustar(seg: number): void { conDeshacer(`Reloj ${seg > 0 ? '+' : '−'}${Math.abs(seg) >= 60 ? Math.abs(seg) / 60 + ' min' : Math.abs(seg) + ' s'}`, () => cambiar((S, c) => { const r = S.clock; r.baseMs = Math.max(0, clockMs(r) + seg * 1000); r.startedAt = c.ahora(); })); }

// ---- gráficos en pantalla ----
/** Teclas de los gráficos, en el orden de la consola. */
export const TECLAS: readonly { id: string; txt: string; equipo?: Lado }[] = [
  { id: 'tBug', txt: 'Marcador' },
  { id: 'tIntro', txt: 'Presentación' },
  { id: 'tResult', txt: 'Resultado' },
  { id: 'tHalf', txt: 'Entretiempo' },
  { id: 'tPens', txt: 'Penales' },
  { id: 'tLower', txt: 'Lower' },
  { id: 'tPerRot', txt: 'Personas' },
  { id: 'tLu1', txt: 'Formación', equipo: 1 },
  { id: 'tLu2', txt: 'Formación', equipo: 2 },
  { id: 'tHg1', txt: 'Holograma', equipo: 1 },
  { id: 'tHg2', txt: 'Holograma', equipo: 2 },
  { id: 'tChM1', txt: '🏆 Campeón', equipo: 1 },
  { id: 'tChM2', txt: '🏆 Campeón', equipo: 2 },
];
/** Tecla tocada: igual que "Mostrar en pantalla" (1er toque = previo, 2º = al aire; ocultar = 1 toque). */
export const tocarTecla = presionar;
/** TOMAR: manda al aire lo que está en previo. */
export function tomar(): boolean { if (!pre.id) return false; presionar(pre.id); return true; }
/** Saca del aire todos los gráficos menos el marcador (y suelta el previo). */
export function sacarTodo(): void {
  const c = panel(); if (!c) return;
  const habia = Object.keys(BOTONES).some(id => id !== 'tBug' && alAire(c.S, id)) || !!c.S.show.per.length;
  cancelarPrevio();
  conDeshacer('Sacar todo', () => cambiar(S => { if (!habia) return false; S.show = Object.assign({}, S.show, { intro: false, half: false, result: false, pens: false, lineup: 0, holo: 0, champ: 0, lower: false, per: [] }); }));
}

// ---- formación en estadio 3D ----
/** pausar: termina de entrar la línea y espera · linea: entra la siguiente y espera · seguir: corre sola hasta el final. */
export function lineupMando(m: 'pausar' | 'linea' | 'seguir'): void {
  cambiar((S, c) => {
    const s = S.show; if (!s.lineup) return false;
    const v = vaAlineacion(s, c.ahora()), hasta = m === 'seguir' ? 0 : LU3D_PARADAS.find(p => p > v.t + .05) || 0;
    S.show = Object.assign({}, s, { luHasta: hasta }, v.quieta ? { luAt: c.ahora(), luPos: v.t } : {});
  });
}
/** Cortina suelta con el logo de PVA (0) o de un equipo. */
export function lanzarCortina(lg: 0 | Lado): void { cambiar(S => { S.cort = { id: Date.now(), lg }; }); }

// ---- música ----
const musicaDe = (S: Estado): Musica => S.music || (S.music = MUS_DEF());
/** ¿Está sonando la música de fondo? */
/** Reproducir / detener el tema elegido. */
export function musicaReproducirDetener(id?: IdTema | Event): void {
  const t = typeof id === 'string' ? id : '';   // con tema: lo pone (si ya suena ese, lo detiene); sin tema: el elegido
  cambiar((S, c) => {
    const m = musicaDe(S); m.byTanda = 0;
    if (m.on && (!t || m.track === t) && !musPos(m, c.ahora()).ended) { musParar(m, c.ahora()); return; }
    if (t) m.track = t;
    m.on = true; m.seq = (m.seq || 0) + 1; m.at = c.ahora(); m.pos = 0; c.ordenMusica(m.seq);
  });
  const c = panel(); if (c && musicaDe(c.S).on) c.avisarSiFaltaEnOBS(musicaDe(c.S).track);
}
/** Himno del Campeonato Nacional: suena una vez desde el comienzo (otro toque lo detiene). Mientras suena, el ambiente
 *  baja a AMB_HIMNO y al terminar vuelve a su volumen (lo hace el overlay). */
export const himno = (): void => musicaReproducirDetener(MUS_HIMNO);
/** "Bajar para hablar" (la música al 25 %). */
export function musicaHablar(): void { cambiar(S => { const m = musicaDe(S); m.duck = !m.duck; }); }

// ---- periodo y tiempo agregado ----
/** Cambia de periodo (los del partido activo: periodosDe). Un tiempo que se juega deja el reloj listo en su inicio. */
export function fijarPeriodo(p: string): void { conDeshacer('Periodo ' + p, () => cambiar((S, c) => { if (S.period === p) return false; ponerPeriodo(S, p, c.ahora()); })); }
/** Minutos agregados (cuadro bajo el reloj); 0 = quitar. */
export function tiempoAgregado(m: number): void { conDeshacer(m ? `Tiempo agregado +${m}` : 'Tiempo agregado quitado', () => cambiar(S => { const v = Math.max(0, Math.min(30, Math.round(m))); if (S.added === v) return false; S.added = v; })); }

// ---- efectos y ambiente (los usan la pestaña Efectos, el mezclador y las secciones Efectos de la Consola y el Táctil) ----
/** Lanza un efecto en OBS (otro toque lo reinicia); id '' = detener. */
export function efectoTocar(id: string): void { cambiar((S, c) => { const o = S.fx || { vol: FX_VOL } as Estado['fx']; S.fx = { id, seq: (o.seq || 0) + 1, at: c.ahora(), vol: o.vol ?? FX_VOL }; }); }
/** Volumen de los efectos, 0–100. */
export function efectoVolumen(v: number): void { cambiar(S => { S.fx = Object.assign({ id: '', seq: 0, at: 0 }, S.fx, { vol: Math.max(0, Math.min(100, v)) / 100 }); }, false); }
/** Un toque enciende ese ambiente (o cruza a él); otro toque lo apaga. */
export function ambienteAlternar(id: string): void { cambiar(S => ambPoner(S, S.amb?.id === id ? '' : id)); }
/** Volumen del ambiente, 0–100 (uno solo para los tres). */
export function ambienteVolumen(v: number): void { cambiar(S => { S.amb = Object.assign({ id: '' }, S.amb, { vol: Math.max(0, Math.min(100, v)) / 100 }); }, false); }
