// Comentarista: cambios de jugador y tarjetas por jugador en el partido ACTIVO (el que está al aire). Usan la
// Formación del equipo (once y suplentes) y valen aunque esté el bloqueo "Partido en curso": son del juego.
import { cambiar, panel } from './contexto.svelte';
import { equipo } from './util';
import { conDeshacer } from './deshacer.svelte';

/** Lugar de un jugador: una línea del once (arquero, defensas, medios, delanteros) o la banca. */
export type Lugar = { k: ClaveXI; i: number } | { k: 'sub'; i: number };
/** Clave de un jugador para lo que le pasó en el partido (amarillas, expulsado, salió). */
export const claveJugador = (p: Puesto): string => p.num + '|' + p.name;
export const enLugar = (t: EquipoConfig, u: Lugar): Puesto | undefined => (u.k === 'sub' ? t.subs : t.xi[u.k])[u.i];
export const estadoDe = (t: Equipo, p: Puesto): EstadoJugador => (t.ply && t.ply[claveJugador(p)]) || {};
const poner = (t: EquipoConfig, u: Lugar, p: Puesto): void => { (u.k === 'sub' ? t.subs : t.xi[u.k])[u.i] = p; };
const copia = (p: Puesto): Puesto => ({ num: p.num, name: p.name });
const txt = (p: Puesto): string => (p.num ? p.num + ' ' : '') + p.name;

/** Cambio sin bloqueo, con deshacer. */
function jugada(desc: string, f: (S: Estado) => void | false): void {
  const c = panel(); if (!c) return;
  conDeshacer(desc, () => c.conPermiso(() => cambiar(f)));
}

/** El que entra (de la banca) toma el puesto exacto del que sale; el que sale pasa a la banca (puede volver a entrar). */
export function sustituir(n: Lado, sale: Lugar, entra: Lugar): void {
  const c = panel(), t0 = c && equipo(c.S, n), a0 = t0 && enLugar(t0, sale), b0 = t0 && enLugar(t0, entra);
  if (!a0 || !b0) return;
  jugada(`Cambio: sale ${txt(a0)}, entra ${txt(b0)}`, S => {
    const t = equipo(S, n), a = enLugar(t, sale), b = enLugar(t, entra);
    if (sale.k === 'sub' || entra.k !== 'sub' || !a || !b || !a.name || !b.name || estadoDe(t, b).r) return false;
    const o = copia(a), i = copia(b), ply = t.ply || (t.ply = {});
    poner(t, sale, i); poner(t, entra, o);
    (ply[claveJugador(o)] || (ply[claveJugador(o)] = {})).o = 1;
    const ei = ply[claveJugador(i)]; if (ei) delete ei.o;
    S.subEv = { team: n, o, i, id: Date.now() };
  });
}

/** Amarilla o roja a un jugador: suma al contador del equipo (como el + del Marcador) y el aviso bajo el marcador
 *  lleva su número y nombre. La roja, o la 2.ª amarilla (que suma solo a las amarillas), lo expulsa: sale de la
 *  cancha a la banca y ya no se puede elegir ni recibir más tarjetas. */
export function tarjetaJugador(n: Lado, u: Lugar, tipo: 'yellow' | 'red'): void {
  const c = panel(), t0 = c && equipo(c.S, n), p0 = t0 && enLugar(t0, u);
  if (!p0) return;
  const dos = tipo === 'yellow' && !!t0 && (estadoDe(t0, p0).y || 0) >= 1;
  jugada(`${dos ? 'Segunda amarilla (expulsión)' : tipo === 'yellow' ? 'Tarjeta amarilla' : 'Tarjeta roja'} a ${txt(p0)}`, S => {
    const t = equipo(S, n), p = enLugar(t, u); if (!p || !p.name) return false;
    const ply = t.ply || (t.ply = {}), e = ply[claveJugador(p)] || (ply[claveJugador(p)] = {});
    if (e.r) return false;
    if (tipo === 'yellow') e.y = (e.y || 0) + 1;
    const fuera = tipo === 'red' || e.y === 2;   // dos amarillas = expulsión
    if (fuera) {
      e.r = 1; delete e.o;
      if (u.k !== 'sub') { t.subs.push(copia(p)); poner(t, u, { num: '', name: '' }); }
    }
    t[tipo] = (t[tipo] || 0) + 1;
    S.cardEv = { team: n, type: tipo === 'yellow' && fuera ? 'yellow2' : tipo, id: Date.now(), p: copia(p) };
  });
}
