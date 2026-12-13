// Nube: inicio de sesión y copia permanente en Firebase (src/comun/nube.ts).
// Cada vez que el panel guarda algo en el servidor MQTT, también va a la nube; al entrar, lo de la nube
// se aplica como si lo entregara el servidor (gana lo más nuevo). La sala queda ligada al usuario:
// en cualquier navegador, al entrar se abre la misma sala (los links de OBS no cambian).
// Las secciones del panel se unen en orden en un solo bloque al compilar (ver orden.json).
const NUBE = NUBE_ACTIVA ? new Nube() : null;
let nubeLista = false;
if (NUBE) {
  Conexion.alGuardar = (t, raw) => { if (nubeLista) NUBE.guardar(t, raw); };
  NUBE.alCambiar = (texto, ok) => PVA_UI.acceso({ nube: texto, nubeOk: ok });
  NUBE.alVencer = () => { nubeLista = false; PVA_UI.acceso({ ver: true, usuario: '', error: 'La sesión ya no es válida: vuelve a entrar.' }); };
  addEventListener('pagehide', () => { NUBE.escribir(); });   // lo pendiente sale antes de cerrar
  if (CATALOGO_AJENO) document.addEventListener('visibilitychange', () => { if (nubeLista && document.visibilityState === 'visible') nubeCatalogo(); });   // ve los cambios del administrador al volver al panel
  if (NUBE.sesion) nubeIniciar(); else PVA_UI.acceso({ ver: true });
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
/** Catálogo compartido (asociaciones, equipos y logos). Usuario: el del administrador reemplaza el suyo y pasa a su sala
 *  (al entrar siempre; después, solo si cambió). Administrador: se juntan el de la nube y el de su sala (lo que esté en
 *  uno solo queda en ambos; si está en los dos, gana el de la sala) y el resultado va a la nube y a la sala. */
async function nubeCatalogo(temas?: readonly (readonly [TemaGuardado, string | null])[]): Promise<void> {
  if (!CATALOGO_AJENO && !ready) { setTimeout(() => nubeCatalogo(temas), 500); return; }   // (el administrador: con lo de su sala ya recibido)
  try {
    for (const t of Nube.CATALOGO as TemaGuardado[]) {
      const raw = temas ? temas.find(x => x[0] === t)?.[1] : await NUBE!.leer(t), eq = t === '/logoseq';
      const nube = raw ? logosValidos(JSON.parse(raw).items) : [], mio = (eq ? L.eq : L.tor) || [];
      const items = CATALOGO_AJENO ? nube : mio.concat(nube.filter(x => !mio.some(y => y.id === x.id || normNombre(y.n) === normNombre(x.n))));
      if (CATALOGO_AJENO ? !raw || (!temas && JSON.stringify(items) === JSON.stringify(mio)) : JSON.stringify(items) === JSON.stringify(nube)) continue;
      if (eq) { L.eq = items; commitLogosEq(); } else { L.tor = items; commitLogosTor(); }
    }
  } catch (e) { /* sin conexión: se queda con el último que recibió */ }
}
async function nubeIniciar(): Promise<void> {
  const N = NUBE!, uid = N.sesion!.uid;
  PVA_UI.acceso({ ver: false, usuario: N.sesion!.email, admin: N.admin, error: '' });
  try {
    // la sala de la cuenta (perfil); una recién recreada en este navegador pasa a ser la de la cuenta
    const p = await N.leer('/perfil');
    let sala = p ? String(JSON.parse(p).room || '') : '';
    if (!ESPERA && sessionStorage.getItem('pva2_salaelegida') === room) { sessionStorage.removeItem('pva2_salaelegida'); sala = ''; }
    if (!sala) {   // cuenta sin sala: la de este navegador (de antes de la nube) o una nueva con código seguro
      sala = ESPERA ? Almacen.leerTexto('room') || randomRoom() : room!;
      Almacen.borrar('room'); N.guardar('/perfil', JSON.stringify({ room: sala })); await N.escribir();
    }
    if (sala !== room) { Almacen.guardar('nube_sala_' + uid, sala); location.reload(); return; }
    const temas = await Promise.all(Conexion.GUARDADOS.map(async t => [t, await N.leer(t)] as const));
    nubeLista = true;
    const primera = !temas.some(([t, raw]) => raw && t === '/state');
    // lo de la nube se aplica como si lo entregara el servidor (la primera vez no hay nada propio que traer).
    // El catálogo aparte: un usuario lo recibe tal cual; el administrador junta el de la nube con el de su sala.
    if (!primera) for (const [t, raw] of temas) if (raw && !Nube.CATALOGO.includes(t)) conn!.cargar(t, raw);
    nubeCatalogo(temas);
    if (primera) {   // se sube todo lo de este panel (cuando ya tenga lo del servidor MQTT)
      const subir = () => { if (!ready) { setTimeout(subir, 500); return; } conn!.completo(); SYNC_KEYS.forEach(resend); toast('Tus datos se copiaron a la nube', true); };
      subir();
    }
    N.alCambiar('☁ Guardado en la nube', true);
  } catch (e) {
    if (!N.sesion) return;   // la sesión venció (ya se pidió entrar de nuevo)
    N.alCambiar('☁ No se pudo leer la nube: ' + Nube.mensaje(e) + ' · se reintenta', false);
    setTimeout(nubeIniciar, 15000);
  }
}
