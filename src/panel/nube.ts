// Nube: inicio de sesión y copia permanente en Firebase (src/comun/nube.ts).
// Cada vez que el panel guarda algo en el servidor MQTT, también va a la nube; al entrar, lo de la nube
// se aplica como si lo entregara el servidor (gana lo más nuevo). La sala queda ligada al usuario:
// en cualquier navegador, al entrar se abre la misma sala (los links de OBS no cambian).
// Las secciones del panel se unen en orden en un solo bloque al compilar (ver orden.json).
const NUBE = NUBE_ACTIVA ? new Nube() : null;
let nubeLista = false, ajustesConexion = 0;   // (ajustesConexion: última revisión de ajustes al conectar; cada servidor avisa, basta una)
// La primera carga del panel (arranque) espera a que la nube responda: si no, publicaría lo de este navegador (o los
// valores iniciales) como más nuevo que lo guardado en la cuenta.
let nubeTerminada = !NUBE || !NUBE.sesion;
const nubeEsperando: (() => void)[] = [];
function trasNube(f: () => void): void { if (nubeTerminada) f(); else nubeEsperando.push(f); }
function nubeTermino(): void { if (nubeTerminada) return; nubeTerminada = true; nubeEsperando.splice(0).forEach(f => f()); }
if (NUBE) {
  Conexion.alGuardar = (t, raw) => { if (nubeLista) NUBE.guardar(t, raw); };
  NUBE.alCambiar = (texto, ok) => PVA_UI.acceso({ nube: texto, nubeOk: ok });
  NUBE.alVencer = () => { nubeLista = false; PVA_UI.acceso({ ver: true, cargando: false, usuario: '', error: 'La sesión ya no es válida: vuelve a entrar.' }); };
  addEventListener('pagehide', () => { NUBE.escribir(); });   // lo pendiente sale antes de cerrar
  if (NUBE.sesion) nubeIniciar(); else PVA_UI.acceso({ ver: true });
}
/** Cómo está guardada la tanda: en el servidor (todos los equipos y OBS) y en la nube de la cuenta. */
function tandaGuardado(): { servidor: 'ok' | 'pend' | 'off'; nube: 'ok' | 'pend' | 'error' | 'sin'; at: number; error: string } {
  const servidor = SY.tanda && !SY.tanda.ok ? (online ? 'pend' : 'off') : 'ok';
  if (!NUBE || !NUBE.sesion || !nubeLista) return { servidor, nube: 'sin', at: 0, error: '' };
  const e = NUBE.errorDe['/tanda'] || '';
  return { servidor, nube: NUBE.pendiente('/tanda') ? 'pend' : e ? 'error' : 'ok', at: NUBE.guardadoAt['/tanda'] || 0, error: e };
}
/** Guarda ya un tema en la nube y lo comprueba leyéndolo de vuelta (botón Guardar de la tanda, fotos de jugadores). */
async function nubeComprobar(tema: '/tanda' | '/logos', igual: (d: any) => boolean): Promise<{ ok: boolean; msg: string }> {
  if (!NUBE || !NUBE.sesion || !nubeLista) return { ok: !!online, msg: online ? 'Enviada al servidor (sin sesión: no va a la nube)' : 'Sin conexión: se envía al reconectar' };
  try {
    await NUBE.escribir();
    if (NUBE.errorDe[tema]) return { ok: false, msg: 'No se pudo guardar en la nube: ' + NUBE.errorDe[tema] + ' · se reintenta' };
    const [raw] = await NUBE.leer([tema]);
    return raw && igual(JSON.parse(raw)) ? { ok: true, msg: 'Guardada y comprobada en la nube' } : { ok: false, msg: 'La nube tiene otra versión: se reintenta' };
  } catch (e) { return { ok: false, msg: 'Sin comprobar en la nube: ' + Nube.mensaje(e) }; }
}
async function tandaGuardarAhora(): Promise<{ ok: boolean; msg: string }> {
  if (!conn || !TS) return { ok: false, msg: 'Aún no carga la tanda' };
  tdPublish(true);
  return nubeComprobar('/tanda', d => JSON.stringify(d.tanda) === JSON.stringify(TND_paraGuardar(TS!)));
}
/** Inicio de sesión (pantalla de acceso). Devuelve el error en palabras, o '' si entró. */
async function nubeEntrar(email: string, clave: string): Promise<string> {
  if (!NUBE) return '';
  try { await NUBE.entrar(email.trim(), clave); } catch (e) { return Nube.mensaje(e); }
  nubeIniciar(); return '';
}
async function nubeSalir(): Promise<void> {
  if (!NUBE) return;
  await NUBE.escribir(); NUBE.salir(); location.reload();   // vuelve a la espera, sin sala
}
/** Cambia la sala (Recrear sala): con la nube pasa a ser la de la cuenta; sin nube, la de este navegador. */
function cambiarSala(r: string): void {
  sessionStorage.setItem('pva2_salaelegida', r);
  if (NUBE && NUBE.sesion) { Almacen.guardar('nube_sala_' + NUBE.sesion.uid, r); location.reload(); return; }
  Almacen.guardar('room', r);
  const q = new URLSearchParams(location.search); q.set('sala', r); location.search = '?' + q.toString();
}
// ---- ajustes de la cuenta: servidores en uso, usuario y clave del servidor privado (panel y OBS) y llave de GitHub ----
// Se guardan en la nube (solo los lee su dueño) y se aplican en todos los equipos con la misma cuenta. El diseño del
// panel y el tema quedan por equipo. Al cambiarlos, los demás paneles reciben un aviso sin datos (/cuenta) y los leen
// de la nube; también se revisan al abrir el panel, al volver a la página, al reconectarse y cada minuto. La nube manda;
// un cambio local que no alcanzó a subir queda pendiente (ajustes_pend) y se sube primero.
interface AjustesCuenta { red: Red; panel: { u: string; p: string } | null; obs: { u: string; p: string } | null; ghRepo: string; ghToken: string; at: number }
function ajustesLocales(): AjustesCuenta {
  const v = Almacen.leerTexto('red');
  return { red: v === 'privado' || v === 'ambos' ? v : 'publico', panel: Almacen.credencial('priv_panel'), obs: Almacen.credencial('priv_obs'),
    ghRepo: Almacen.leerTexto('gh_repo') || '', ghToken: Almacen.leerTexto('gh_token') || '', at: +(Almacen.leerTexto('ajustes_at') || 0) || 0 };
}
const conexionDe = (a: AjustesCuenta): string => JSON.stringify([a.red, a.panel, a.obs]);
function ajustesAplicar(a: AjustesCuenta): void {
  Almacen.guardar('red', a.red);
  for (const [k, c] of [['priv_panel', a.panel], ['priv_obs', a.obs]] as const) if (c && c.u) Almacen.guardar(k, c); else Almacen.borrar(k);
  if (a.ghRepo) Almacen.guardar('gh_repo', a.ghRepo); else Almacen.borrar('gh_repo');
  if (a.ghToken) Almacen.guardar('gh_token', a.ghToken); else Almacen.borrar('gh_token');
  Almacen.guardar('ajustes_at', String(a.at));
}
const ajustesValidos = (x: unknown): x is AjustesCuenta => !!x && typeof x === 'object' && ['publico', 'privado', 'ambos'].includes((x as AjustesCuenta).red) && typeof (x as AjustesCuenta).at === 'number';
let ajustesLeyendo = false, ajustesOtraVez = false, ajustesAvisado = false;
/** Trae los ajustes de la cuenta. Si son más nuevos que los de este navegador, se aplican (y si cambió la conexión, se
 *  recarga para conectarse a los servidores nuevos); si los de aquí son más nuevos (o la nube no tiene), se suben. */
async function ajustesSincronizar(): Promise<void> {
  if (!NUBE || !NUBE.sesion) return;
  if (ajustesLeyendo) { ajustesOtraVez = true; return; }   // aviso durante una lectura: se vuelve a leer al terminar
  ajustesLeyendo = true;
  try {
    const raw = await NUBE.leerAjustes(); let n: unknown = null; try { n = raw ? JSON.parse(raw) : null; } catch { /* dañado */ }
    const loc = ajustesLocales(), nube = ajustesValidos(n) ? n : null;
    if (Almacen.leerTexto('ajustes_pend') || !nube) {
      // un cambio de aquí que no alcanzó a subir (o la cuenta aún no tiene ajustes): se sube, siempre después del de la nube
      loc.at = Math.max(Date.now(), loc.at, nube ? nube.at + 1 : 0); Almacen.guardar('ajustes_at', String(loc.at));
      await NUBE.guardarAjustes(JSON.stringify(loc)); Almacen.borrar('ajustes_pend');
    } else if (nube.at !== loc.at) {
      // la nube manda (sin comparar relojes: el del teléfono y el del computador pueden no coincidir)
      const recargar = conexionDe(nube) !== conexionDe(loc); ajustesAplicar(nube);
      if (recargar) { toast('☁ Servidores de tu cuenta: conectando…', true); setTimeout(() => { const q = new URLSearchParams(location.search); q.delete('red'); location.href = location.pathname + '?' + q.toString(); }, 900); }
    }
  } catch { /* sin red: se reintenta en la próxima revisión */ }
  finally { ajustesLeyendo = false; if (ajustesOtraVez) { ajustesOtraVez = false; ajustesSincronizar(); } if (NUBE && NUBE.sinReglaPrivada && !ajustesAvisado) { ajustesAvisado = true; toast('☁ Ajustes de la cuenta guardados sin la carpeta privada: falta la regla de Firebase'); } }
}
/** Guarda en este navegador y en la cuenta un cambio de ajustes, y avisa a los otros paneles de la cuenta. Si no
 *  alcanza a subir, queda pendiente y se sube en la próxima revisión. */
async function ajustesGuardar(c: Partial<AjustesCuenta>): Promise<void> {
  const loc = ajustesLocales(), a = Object.assign(loc, c, { at: Math.max(Date.now(), loc.at + 1) }); ajustesAplicar(a);
  Almacen.guardar('ajustes_pend', '1');
  if (!NUBE || !NUBE.sesion) return;
  try { await NUBE.guardarAjustes(JSON.stringify(a)); Almacen.borrar('ajustes_pend'); if (conn) await conn.publishCuenta(); }   // (aviso antes de recargar: si no, se corta)
  catch { toast('☁ No se pudieron guardar los ajustes en tu cuenta (se reintenta al volver)'); }
}
if (NUBE) {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && nubeLista) ajustesSincronizar(); });
  setInterval(() => { if (document.visibilityState === 'visible' && nubeLista) ajustesSincronizar(); }, 60000);
  if (conn) conn.onConnect(() => { if (nubeLista && Date.now() - ajustesConexion > 5000) { ajustesConexion = Date.now(); ajustesSincronizar(); } });   // al reconectar (teléfono desbloqueado): se revisa enseguida
}

async function nubeIniciar(): Promise<void> {
  const N = NUBE!, uid = N.sesion!.uid;
  // mientras llegan los datos de la nube no se edita (lo editado antes ganaría a lo guardado); sin internet, se suelta a los 10 s
  PVA_UI.acceso({ ver: false, usuario: N.sesion!.email, admin: N.admin, error: '', cargando: true });
  const soltar = setTimeout(() => { PVA_UI.acceso({ cargando: false }); nubeTermino(); }, 10000);
  try {
    // la sala de la cuenta (perfil) y todos los temas, en una sola consulta; una sala recién recreada aquí pasa a ser la de la cuenta
    const [p, ...raws] = await N.leer(['/perfil', ...Conexion.GUARDADOS]);
    let sala = p ? String(JSON.parse(p).room || '') : '';
    if (!ESPERA && sessionStorage.getItem('pva2_salaelegida') === room) { sessionStorage.removeItem('pva2_salaelegida'); sala = ''; }
    if (!sala) {   // cuenta sin sala: la de este navegador (de antes de la nube) o una nueva con código seguro
      sala = ESPERA ? Almacen.leerTexto('room') || randomRoom() : room!;
      Almacen.borrar('room'); N.guardar('/perfil', JSON.stringify({ room: sala })); await N.escribir();
    }
    if (sala !== room) { Almacen.guardar('nube_sala_' + uid, sala); location.reload(); return; }
    const temas = Conexion.GUARDADOS.map((t, i) => [t, raws[i]] as const);
    nubeLista = true; ajustesConexion = Date.now(); ajustesSincronizar();
    const primera = !temas.some(([t, raw]) => raw && t === '/state');
    // lo de la nube se aplica como si lo entregara el servidor (la primera vez no hay nada propio que traer)
    if (!primera) for (const [t, raw] of temas) if (raw) conn!.cargar(t, raw);
    if (primera) {   // se sube todo lo de este panel (cuando ya tenga lo del servidor MQTT)
      const subir = () => { if (!ready) { setTimeout(subir, 500); return; } conn!.completo(); SYNC_KEYS.forEach(resend); toast('Tus datos se copiaron a la nube', true); };
      subir();
    }
    N.alCambiar('☁ Guardado en la nube', true);
    clearTimeout(soltar); PVA_UI.acceso({ cargando: false });
    nubeTermino();
  } catch (e) {
    if (!N.sesion) return;   // la sesión venció (ya se pidió entrar de nuevo)
    N.alCambiar('☁ No se pudo leer la nube: ' + Nube.mensaje(e) + ' · se reintenta', false);
    clearTimeout(soltar); PVA_UI.acceso({ cargando: false });
    nubeTermino();   // (mientras, con lo de este equipo)
    setTimeout(nubeIniciar, 15000);
  }
}
