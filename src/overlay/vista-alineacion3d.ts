// Vista de la formación en estadio 3D y de las cortinas con logo (lib3d/alineacion3d.js, se carga solo al usarla).
// Todos los archivos del overlay comparten el mismo ámbito global (se cargan en orden en overlay.html).
/** Formación al aire en Lista o Cancha (0 = ninguna, o va en estadio 3D). */
const luClasica = (s: Estado | null): number => (s && s.lineupMode !== '3d' ? s.show.lineup || 0 : 0);
let a3dCarga: Promise<unknown> | null = null, a3dEspera = 0, a3dVisto = '';
function cargarA3D(): Promise<unknown> {
  return a3dCarga || (a3dCarga = import(new URL('lib3d/alineacion3d.js?v=' + STATE_VERSION, document.baseURI).href).catch(e => { a3dCarga = null; console.warn('Estadio 3D no disponible:', e); }));
}
/** Colores propios del equipo [camiseta, detalles] (los del jugador 3D; '' = el del escudo), o null: todos de su escudo. */
const coloresPropios = (n: number): [string, string] | null => { const x = colores3dDe(L, eqS(n).name); return x.cam.c ? [x.cam.c, x.det || paletaEquipo(n).ac] : x.det ? ['', x.det] : null; };
function datosA3D(n: number) {
  const t = eqS(n), X = xiLines(t), a = S!.lu3d, s = S!.show;
  return { n, key: n + '|' + t.name, nombre: t.name, esquema: t.formation, logo: teamLogo(S, L, n as Lado), colores: coloresPropios(n),
    filas: XI_KEYS.map(k => X[k].map(p => { const c = claveFoto(L, t.name, p.name), e = encuadreFoto(L[c + '#']); return { num: p.num, nombre: p.name, pos: XI_POS[k], foto: p.name ? urlSegura(L[c]) : '', zoom: e.z, dy: e.y, recorte: e.s }; })),
    fondo: a.f, forma: a.t, cortina: a.c, logoCortina: a.l, vista: a.v, mueve: !!a.m, derecha: (n === 2) !== !!a.i, lite: !!S!.lite, tiempos: LU3D_LINEAS, at: s.luAt || 0, pos: s.luPos || 0, hasta: s.luHasta || 0, ahora: () => Date.now() - clockSkew,
    // la demora con que partió en OBS: OBS la informa y las vistas del panel la usan (como la entrada de la tanda)
    entrada: () => (PREVIEW && TND_ENTRADA.a === s.luAt ? TND_ENTRADA.l : null), partio: (l: number) => { if (!PREVIEW) { TND_ENTRADA.a = s.luAt || 0; TND_ENTRADA.l = l; musReport(true); } } };
}
/** Pone, actualiza o saca la formación 3D. fresco = llegó recién (no es lo guardado al abrir el overlay). */
function syncA3D(fresco: boolean, P: Estado | null) {
  const n = S!.lineupMode === '3d' ? S!.show.lineup || 0 : 0, c = S!.cort;
  if (fresco && P && c.id && c.id !== P.cort.id) { const o = c.lg ? { logo: teamLogo(S, L, c.lg), colores: coloresPropios(c.lg) } : { logo: 'pva' }; cargarA3D().then(() => window.A3D?.cortina(o)); }
  if (n) {
    const d = datosA3D(n), k = JSON.stringify(d); if (k === a3dVisto) return; a3dVisto = k;
    cargarA3D().then(() => { if (a3dVisto === k) window.A3D?.set(d, fresco); });
  } else if (a3dVisto) { a3dVisto = ''; cargarA3D().then(() => { if (!a3dVisto) window.A3D?.set(null); }); }
  else if (S!.lineupMode === '3d' && !a3dEspera && !PREVIEW) a3dEspera = setTimeout(() => cargarA3D().then(() => { if (S) window.A3D?.precargar(datosA3D(1)); }), 5000);   // listo antes de mostrarla
}
